import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

export function globToRegExp(pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '<<<GLOBSTAR_SLASH>>>')
    .replace(/\*\*/g, '<<<GLOBSTAR>>>')
    .replace(/\*/g, '[^/]*')
    .replace(/<<<GLOBSTAR_SLASH>>>/g, '(?:.*/)?')
    .replace(/<<<GLOBSTAR>>>/g, '.*');
  return new RegExp(`^${escaped}$`);
}

export function matchesAny(filePath, patterns = []) {
  const normalized = filePath.replace(/\\/g, '/');
  return patterns.some((pattern) => globToRegExp(pattern).test(normalized));
}

export function classifyPath(filePath, manifest, bridgeFiles = ['src/index.ts']) {
  const normalized = filePath.replace(/\\/g, '/');
  const ownership = manifest?.ownership ?? {};
  if (matchesAny(normalized, ['tests/**', 'sync/**', '.github/**', 'docs/**'])) {
    return { category: 'source-only', action: 'preserve' };
  }
  if (matchesAny(normalized, ownership.generatedPaths ?? ['cms/generated/**'])) {
    return { category: 'generated', action: 'preserve' };
  }
  if (normalized.startsWith('migrations/')) {
    return { category: 'migration', action: 'append-only' };
  }
  if (bridgeFiles.includes(normalized)) {
    return { category: 'bridge', action: 'review-patch' };
  }
  if (matchesAny(normalized, ownership.projectOwnedPaths ?? [])) {
    return { category: 'project-owned', action: 'preserve' };
  }
  if (matchesAny(normalized, ownership.managedPaths ?? [])) {
    return { category: 'managed', action: 'sync' };
  }
  return { category: 'unknown', action: 'stop-and-report' };
}

// A consumer without its own check list still runs the shared verify command.
export const defaultConsumerChecks = ['npm run verify'];
export function consumerChecks(consumer) {
  return consumer.checks?.length ? consumer.checks : defaultConsumerChecks;
}

export function git(cwd, args, options = {}) {
  const result = spawnSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

export function gitOrThrow(cwd, args, options = {}) {
  const result = git(cwd, args, options);
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed (${result.status}): ${(result.stderr || result.stdout).trim()}`);
  }
  return result.stdout.trim();
}

function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

function normalizeSql(sql) {
  return sql.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function findEquivalentMigration(sourceRepoDir, consumerDir, migrationPath, consumerConfig) {
  const mapped = consumerConfig.equivalentMigrations?.[migrationPath];
  if (mapped && existsSync(join(consumerDir, mapped))) {
    return { equivalent: true, targetPath: mapped, reason: 'configured-mapping' };
  }
  const directTarget = join(consumerDir, migrationPath);
  if (existsSync(directTarget)) {
    return { equivalent: true, targetPath: migrationPath, reason: 'same-path-exists' };
  }
  const sourceFile = join(sourceRepoDir, migrationPath);
  if (!existsSync(sourceFile)) return { equivalent: false };
  const sourceNorm = normalizeSql(readFileSync(sourceFile, 'utf8'));
  const migrationsDir = join(consumerDir, 'migrations');
  if (!existsSync(migrationsDir)) return { equivalent: false };
  const existingFiles = git(consumerDir, ['ls-files', 'migrations']).stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  for (const rel of existingFiles) {
    const abs = join(consumerDir, rel);
    if (!existsSync(abs)) continue;
    if (normalizeSql(readFileSync(abs, 'utf8')) === sourceNorm) {
      return { equivalent: true, targetPath: rel, reason: 'normalized-sql-match' };
    }
  }
  return { equivalent: false };
}

export function buildPrBody({
  consumer,
  fromCommit,
  toCommit,
  commits,
  appliedManaged,
  appliedBridges,
  skippedProjectOwned,
  newMigrations,
  skippedEquivalentMigrations,
  conflicts,
  unknownPaths,
  testResults,
}) {
  const shortFrom = fromCommit ? fromCommit.slice(0, 7) : 'none';
  const shortTo = toCommit.slice(0, 7);
  const lines = [
    `## JoripCMS 공통 코드 동기화 (\`${shortFrom}..${shortTo}\`)`,
    '',
    `- **원본 저장소**: \`JoripSpace/JoripCMS\``,
    `- **원본 커밋 범위**: \`${fromCommit || '(초기 동기화)'}\` → \`${toCommit}\``,
    `- **대상 사이트**: ${consumer.name} (\`${consumer.repo}\` / JoripSpace \`${consumer.joripspaceProject}\`)`,
    '',
    '### 포함 커밋',
    ...(commits.length ? commits.map((c) => `- ${c}`) : ['- (커밋 목록 없음)']),
    '',
    '### 변경 요약',
    `- 공통 관리 파일 반영: **${appliedManaged.length}건**`,
    ...(appliedManaged.length ? appliedManaged.map((f) => `  - \`${f}\``) : []),
    `- 사이트 연결(브리지) 파일 검토 항목: **${appliedBridges.length}건**`,
    ...(appliedBridges.length
      ? appliedBridges.map((b) => `  - \`${b.path}\` (${b.status}): ${b.note}`)
      : []),
    `- 보존된 프로젝트 소유/생성 경로(스킵): **${skippedProjectOwned.length}건**`,
    ...(skippedProjectOwned.length ? skippedProjectOwned.map((f) => `  - \`${f}\``) : []),
    '',
    '### DB 마이그레이션 여부',
  ];

  if (newMigrations.length) {
    lines.push(
      '> [!WARNING]',
      '> **새 DB 마이그레이션이 포함되어 있습니다. 운영 스키마 호환성 검토 및 적용 승인이 완료될 때까지 자동 배포가 보류됩니다.**',
      '',
      ...newMigrations.map((m) => `- 신규: \`${m}\``),
      '',
      '#### 적용 절차 및 복구 방법',
      `1. 운영 스키마 확인: \`joripspace db schema --project ${consumer.joripspaceProject} --json\``,
      `2. 배포 전 체크포인트/백업: \`joripspace checkpoint save --project ${consumer.joripspaceProject} --label "pre-migration-${shortTo}"\``,
      `3. 마이그레이션 적용: ${newMigrations.map((m) => `\`joripspace db migrate --project ${consumer.joripspaceProject} --file ${m}\``).join(', ')}`,
      `4. 복구 방법: forward-only 원칙에 따라 스키마/데이터 이상 시 이전 배포 롤백(\`joripspace rollback\`) 및 보정 마이그레이션 적용`,
      `5. 적용 완료 후 병합된 커밋에서 배포 워크플로우를 \`migration_approved=true\`로 실행하거나 승인 커밋을 병합합니다.`,
    );
  } else {
    lines.push('- 신규 DB 마이그레이션 없음 (자동 배포 가능)');
  }

  if (skippedEquivalentMigrations.length) {
    lines.push(
      '',
      '#### 이미 적용된 동등 마이그레이션 (재적용 제외)',
      ...skippedEquivalentMigrations.map((m) => `- \`${m.source}\` ↔ \`${m.target}\` (${m.reason})`),
    );
  }

  if (conflicts.length || unknownPaths.length) {
    lines.push('', '### 수동 검토 필요 (충돌 / 소유권 불명확)');
    for (const c of conflicts) lines.push(`- 충돌: \`${c.path}\` — ${c.reason}`);
    for (const u of unknownPaths) lines.push(`- 소유권 미분류: \`${u}\``);
  }

  lines.push(
    '',
    '### 검증 결과',
    ...(testResults?.length
      ? testResults.map((r) => `- ${r.ok ? '✅' : '❌'} \`${r.command}\`${r.detail ? ` (${r.detail})` : ''}`)
      : consumerChecks(consumer).map((cmd) => `- [ ] \`${cmd}\` (GitHub Actions PR 필수 검사에서 실행)`)),
    '',
    `<!-- joripcms-sync:from=${fromCommit || ''} to=${toCommit} migrations=${newMigrations.join(',')} -->`,
  );

  return lines.join('\n');
}

export function syncSingleConsumer({
  sourceRepoDir,
  consumer,
  consumerDir,
  targetSha,
  dryRun = false,
  runChecks = false,
}) {
  const metadataAbs = join(consumerDir, consumer.metadataPath || '.joripspace/cms-template.json');
  const manifestAbs = join(consumerDir, consumer.manifestPath || 'template.manifest.json');
  if (!existsSync(metadataAbs)) {
    return { id: consumer.id, status: 'error', reason: `missing_metadata:${consumer.metadataPath}` };
  }
  if (!existsSync(manifestAbs)) {
    return { id: consumer.id, status: 'error', reason: `missing_manifest:${consumer.manifestPath}` };
  }

  const metadata = JSON.parse(readFileSync(metadataAbs, 'utf8'));
  const manifest = JSON.parse(readFileSync(manifestAbs, 'utf8'));
  const fromCommit = metadata.sourceCommit || metadata.source?.commit || '';

  if (fromCommit && fromCommit === targetSha) {
    return {
      id: consumer.id,
      status: 'up_to_date',
      fromCommit,
      toCommit: targetSha,
      reason: 'already_at_target_commit',
    };
  }

  // Ensure fromCommit exists in sourceRepoDir
  if (!fromCommit || git(sourceRepoDir, ['cat-file', '-e', `${fromCommit}^{commit}`]).status !== 0) {
    return {
      id: consumer.id,
      status: 'blocked',
      fromCommit,
      toCommit: targetSha,
      reason: fromCommit ? `unknown_source_commit:${fromCommit}` : 'missing_source_commit_baseline',
    };
  }

  const diffOut = gitOrThrow(sourceRepoDir, ['diff', '--name-status', '--no-renames', `${fromCommit}..${targetSha}`]);
  const changedEntries = diffOut
    ? diffOut.split(/\r?\n/).filter(Boolean).map((line) => {
        const [status, ...rest] = line.split('\t');
        return { status: status.trim(), path: rest.join('\t').trim() };
      })
    : [];

  if (!changedEntries.length) {
    return {
      id: consumer.id,
      status: 'up_to_date',
      fromCommit,
      toCommit: targetSha,
      reason: 'no_file_changes',
    };
  }

  const commitsOut = gitOrThrow(sourceRepoDir, ['log', '--oneline', `${fromCommit}..${targetSha}`]);
  const commits = commitsOut ? commitsOut.split(/\r?\n/).filter(Boolean) : [];

  const appliedManaged = [];
  const appliedBridges = [];
  const skippedProjectOwned = [];
  const newMigrations = [];
  const skippedEquivalentMigrations = [];
  const conflicts = [];
  const unknownPaths = [];

  for (const entry of changedEntries) {
    const filePath = entry.path;
    const classified = classifyPath(filePath, manifest, consumer.bridgeFiles ?? ['src/index.ts']);

    if (classified.category === 'generated' || classified.category === 'project-owned' || classified.category === 'source-only') {
      skippedProjectOwned.push(filePath);
      continue;
    }

    if (classified.category === 'unknown') {
      unknownPaths.push(filePath);
      continue;
    }

    if (classified.category === 'migration') {
      if (entry.status !== 'A') {
        conflicts.push({ path: filePath, reason: `기존 마이그레이션 변경(${entry.status})은 자동 적용할 수 없습니다.` });
        continue;
      }
      const eq = findEquivalentMigration(sourceRepoDir, consumerDir, filePath, consumer);
      if (eq.equivalent) {
        skippedEquivalentMigrations.push({ source: filePath, target: eq.targetPath, reason: eq.reason });
        continue;
      }
      if (!dryRun) {
        const dest = join(consumerDir, filePath);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, readFileSync(join(sourceRepoDir, filePath)));
      }
      newMigrations.push(filePath);
      continue;
    }

    // managed or bridge: apply 3-way patch from source diff
    const patchResult = git(sourceRepoDir, ['diff', `${fromCommit}..${targetSha}`, '--', filePath]);
    const patch = patchResult.stdout;
    if (!patch.trim()) continue;

    // Check if consumer file already matches targetSha exactly (e.g., already cherry-picked/synced)
    const sourceTargetContent = entry.status === 'D'
      ? null
      : git(sourceRepoDir, ['show', `${targetSha}:${filePath}`], { encoding: 'buffer' }).stdout;
    const consumerAbs = join(consumerDir, filePath);
    if (sourceTargetContent !== null && existsSync(consumerAbs)) {
      const currentBytes = readFileSync(consumerAbs);
      if (sha256(currentBytes) === sha256(sourceTargetContent)) {
        if (classified.category === 'bridge') {
          appliedBridges.push({ path: filePath, status: 'already-matched', note: '동일 내용이 이미 반영됨' });
        } else {
          appliedManaged.push(filePath);
        }
        continue;
      }
    }

    const applyCheckArgs = ['apply', '--check', '--whitespace=nowarn'];
    const check = git(consumerDir, applyCheckArgs, { input: patch });
    if (check.status !== 0) {
      conflicts.push({
        path: filePath,
        reason: classified.category === 'bridge'
          ? '사이트 연결 파일(브리지)에 커스텀 변경이 있어 자동 병합이 충돌했습니다.'
          : '소비 프로젝트의 커스텀 수정과 충돌했습니다.',
        detail: (check.stderr || check.stdout).trim().slice(0, 400),
      });
      continue;
    }

    if (!dryRun) {
      const applied = git(consumerDir, ['apply', '--whitespace=nowarn'], { input: patch });
      if (applied.status !== 0) {
        conflicts.push({ path: filePath, reason: '패치 적용 실패', detail: applied.stderr.trim().slice(0, 400) });
        continue;
      }
    }

    if (classified.category === 'bridge') {
      appliedBridges.push({ path: filePath, status: 'patched', note: '공통 브리지 변경이 깔끔하게 패치됨 — PR에서 별도 검토 권장' });
    } else {
      appliedManaged.push(filePath);
    }
  }

  if (conflicts.length || unknownPaths.length) {
    // Roll back partial working tree changes on conflict so consumer repo stays clean
    if (!dryRun) {
      git(consumerDir, ['checkout', '--', '.']);
      git(consumerDir, ['clean', '-fd', 'migrations']);
    }
    const prBody = buildPrBody({
      consumer,
      fromCommit,
      toCommit: targetSha,
      commits,
      appliedManaged,
      appliedBridges,
      skippedProjectOwned,
      newMigrations,
      skippedEquivalentMigrations,
      conflicts,
      unknownPaths,
      testResults: [],
    });
    return {
      id: consumer.id,
      status: 'conflict',
      fromCommit,
      toCommit: targetSha,
      conflicts,
      unknownPaths,
      prBody,
    };
  }

  // Update metadata sourceCommit
  metadata.sourceCommit = targetSha;
  if (!dryRun) {
    writeFileSync(metadataAbs, JSON.stringify(metadata, null, 2) + '\n', 'utf8');
  }

  const testResults = [];
  if (runChecks && !dryRun) {
    for (const command of consumerChecks(consumer)) {
      const res = spawnSync(command, { cwd: consumerDir, shell: true, encoding: 'utf8' });
      testResults.push({
        command,
        ok: res.status === 0,
        detail: res.status === 0 ? 'pass' : (res.stderr || res.stdout).trim().slice(0, 300),
      });
      if (res.status !== 0) break;
    }
  }

  const prBody = buildPrBody({
    consumer,
    fromCommit,
    toCommit: targetSha,
    commits,
    appliedManaged,
    appliedBridges,
    skippedProjectOwned,
    newMigrations,
    skippedEquivalentMigrations,
    conflicts: [],
    unknownPaths: [],
    testResults,
  });

  const checksFailed = testResults.some((r) => !r.ok);
  return {
    id: consumer.id,
    status: checksFailed ? 'checks_failed' : 'synced',
    fromCommit,
    toCommit: targetSha,
    appliedManaged,
    appliedBridges,
    skippedProjectOwned,
    newMigrations,
    skippedEquivalentMigrations,
    dbReviewRequired: newMigrations.length > 0,
    testResults,
    prBody,
  };
}

async function githubApi(token, method, endpoint, body) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  if (!res.ok) {
    throw new Error(`GitHub API ${method} ${endpoint} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function upsertSyncPr({ token, consumer, syncBranch, toCommit, prBody, dbReviewRequired }) {
  const [owner, repo] = consumer.repo.split('/');
  const title = `chore(cms): JoripCMS 동기화 (${toCommit.slice(0, 7)})${dbReviewRequired ? ' [DB 검토 필요]' : ''}`;
  const openPrs = await githubApi(
    token,
    'GET',
    `/repos/${owner}/${repo}/pulls?state=open&head=${encodeURIComponent(`${owner}:${syncBranch}`)}&base=${encodeURIComponent(consumer.defaultBranch)}`,
  );
  if (Array.isArray(openPrs) && openPrs.length > 0) {
    const existing = openPrs[0];
    await githubApi(token, 'PATCH', `/repos/${owner}/${repo}/pulls/${existing.number}`, { title, body: prBody });
    return { action: 'updated', number: existing.number, url: existing.html_url };
  }
  const created = await githubApi(token, 'POST', `/repos/${owner}/${repo}/pulls`, {
    title,
    head: syncBranch,
    base: consumer.defaultBranch,
    body: prBody,
  });
  return { action: 'created', number: created.number, url: created.html_url };
}

async function main() {
  const args = process.argv.slice(2);
  const getArg = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const sourceRepoDir = resolve(getArg('--source') || process.cwd());
  const configPath = resolve(getArg('--config') || join(sourceRepoDir, 'sync/consumers.json'));
  const targetFilter = getArg('--target');
  const targetSha = getArg('--to') || gitOrThrow(sourceRepoDir, ['rev-parse', 'HEAD']);
  const dryRun = args.includes('--dry-run');
  const openPr = args.includes('--open-pr');
  const runChecks = args.includes('--run-checks');
  const token = process.env.JORIPCMS_SYNC_TOKEN || process.env.GH_TOKEN || '';

  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  const consumers = config.consumers.filter((c) => c.enabled !== false && (!targetFilter || c.id === targetFilter));
  const results = [];

  for (const consumer of consumers) {
    const workDir = mkdtempSync(join(tmpdir(), `joripcms-sync-${consumer.id}-`));
    try {
      const authUrl = token
        ? `https://x-access-token:${token}@github.com/${consumer.repo}.git`
        : `https://github.com/${consumer.repo}.git`;
      const clone = spawnSync('git', ['clone', '--depth', '50', '--branch', consumer.defaultBranch, authUrl, workDir], {
        encoding: 'utf8',
      });
      if (clone.status !== 0) {
        results.push({ id: consumer.id, status: 'error', reason: `clone_failed:${(clone.stderr || '').trim().slice(0, 300)}` });
        continue;
      }

      const syncBranch = consumer.syncBranch || config.defaultSyncBranch || 'chore/joripcms-sync';
      gitOrThrow(workDir, ['checkout', '-B', syncBranch]);

      const result = syncSingleConsumer({
        sourceRepoDir,
        consumer,
        consumerDir: workDir,
        targetSha,
        dryRun,
        runChecks,
      });

      if (result.status === 'synced' && !dryRun && openPr) {
        if (!token) throw new Error('JORIPCMS_SYNC_TOKEN is required when --open-pr is enabled');
        gitOrThrow(workDir, ['config', 'user.name', 'joripcms-sync[bot]']);
        gitOrThrow(workDir, ['config', 'user.email', 'joripcms-sync[bot]@users.noreply.github.com']);
        gitOrThrow(workDir, ['add', '-A']);

        // Compare new tree with existing remote sync branch to prevent duplicate commits on re-run
        const newTree = gitOrThrow(workDir, ['write-tree']);
        const fetchExisting = git(workDir, ['fetch', 'origin', syncBranch]);
        let sameAsRemoteBranch = false;
        if (fetchExisting.status === 0) {
          const existingTree = gitOrThrow(workDir, ['rev-parse', `FETCH_HEAD^{tree}`]);
          sameAsRemoteBranch = existingTree === newTree;
        }

        if (!sameAsRemoteBranch) {
          gitOrThrow(workDir, ['commit', '-m', `chore(cms): sync JoripCMS ${targetSha.slice(0, 7)}`]);
          gitOrThrow(workDir, ['push', '--force-with-lease', 'origin', syncBranch]);
        }

        result.pr = await upsertSyncPr({
          token,
          consumer,
          syncBranch,
          toCommit: targetSha,
          prBody: result.prBody,
          dbReviewRequired: result.dbReviewRequired,
        });
        result.skippedDuplicatePush = sameAsRemoteBranch;
      }

      results.push(result);
    } catch (error) {
      results.push({ id: consumer.id, status: 'error', reason: error instanceof Error ? error.message : String(error) });
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }

  console.log(JSON.stringify({ sourceCommit: targetSha, results }, null, 2));
  if (results.some((r) => r.status === 'error')) {
    process.exitCode = 1;
  }
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isCli) {
  await main();
}
