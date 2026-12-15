import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

export function detectNewMigrations(cwd, baseRef = 'HEAD~1', headRef = 'HEAD') {
  const diff = spawnSync('git', ['-C', cwd, 'diff', '--name-status', '--diff-filter=A', `${baseRef}..${headRef}`, '--', 'migrations'], {
    encoding: 'utf8',
  });
  if (diff.status !== 0) return [];
  return diff.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split('\t')[1])
    .filter((file) => file && file.endsWith('.sql'));
}

export function runCommandStep(step, cwd, env = process.env) {
  const res = spawnSync(step.command, { cwd, env, shell: true, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  return {
    name: step.name,
    command: step.command,
    ok: res.status === 0,
    status: res.status ?? 1,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
  };
}

export function parseJsonTail(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {}
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '{' || trimmed[i] === '[') {
      try {
        return JSON.parse(trimmed.slice(i));
      } catch {}
    }
  }
  return null;
}

export function findExistingDeploymentByLabel(listOutput, label) {
  const parsed = parseJsonTail(listOutput);
  const items = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.deployments)
      ? parsed.deployments
      : Array.isArray(parsed?.items)
        ? parsed.items
        : [];
  return items.find((item) => item?.label === label) || null;
}

export async function runSmokeChecks(prodUrl, smokePaths, fetchImpl = fetch) {
  const results = [];
  for (const item of smokePaths) {
    const url = new URL(item.path, prodUrl).toString();
    try {
      const res = await fetchImpl(url, { redirect: 'follow' });
      const expected = item.expectedStatus ?? [200];
      results.push({
        path: item.path,
        url,
        status: res.status,
        ok: expected.includes(res.status),
      });
    } catch (error) {
      results.push({
        path: item.path,
        url,
        status: 0,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}

export async function executeDeployPipeline({
  cwd = process.cwd(),
  project,
  prodUrl,
  preDeploySteps = [],
  deployCommand,
  deploymentsListCommand,
  smokePaths = [{ path: '/', expectedStatus: [200] }],
  label,
  migrationApproved = false,
  baseRef = 'HEAD~1',
  headRef = 'HEAD',
  stepRunner = runCommandStep,
  fetchImpl = fetch,
}) {
  const newMigrations = detectNewMigrations(cwd, baseRef, headRef);
  if (newMigrations.length > 0 && !migrationApproved) {
    return {
      ok: false,
      status: 'held_for_db_migration',
      project,
      prodUrl,
      newMigrations,
      failedStep: 'db-migration-gate',
      retryCommand: `운영 DB에 ${newMigrations.join(', ')} 적용 및 검증 후 workflow_dispatch(migration_approved=true)로 재실행하세요.`,
    };
  }

  const completedSteps = [];
  for (const step of preDeploySteps) {
    const result = stepRunner(step, cwd);
    completedSteps.push(result);
    if (!result.ok) {
      return {
        ok: false,
        status: 'failed',
        project,
        prodUrl,
        failedStep: step.name,
        completedSteps,
        error: (result.stderr || result.stdout).trim().slice(0, 500),
        retryCommand: `실패 단계(${step.name}) 원인 해결 후 Actions에서 'Deploy to JoripSpace'를 workflow_dispatch로 재실행하세요.`,
      };
    }
  }

  // Execute deploy with lost-response recovery: check deployments list before retrying
  const deployStep = { name: 'deploy', command: `${deployCommand} --label "${label}" --json` };
  let deployResult = stepRunner(deployStep, cwd);
  let deployment = deployResult.ok ? parseJsonTail(deployResult.stdout) : null;

  if (!deployResult.ok || !deployment?.deployment_id) {
    const listStep = {
      name: 'deployments-check',
      command: deploymentsListCommand || `npx --yes @joripspace/cli@latest deployments --project ${project} --json`,
    };
    const listResult = stepRunner(listStep, cwd);
    const recovered = listResult.ok ? findExistingDeploymentByLabel(listResult.stdout, label) : null;
    if (recovered && (recovered.status === 'success' || recovered.status === 'active')) {
      deployment = {
        deployment_id: recovered.deployment_id || recovered.id,
        url: recovered.url || prodUrl,
        status: recovered.status,
        recoveredFromHistory: true,
      };
    } else {
      // Safe retry once because label was not recorded in deployments
      deployResult = stepRunner(deployStep, cwd);
      deployment = deployResult.ok ? parseJsonTail(deployResult.stdout) : null;
      if (!deployResult.ok || !deployment?.deployment_id) {
        return {
          ok: false,
          status: 'failed',
          project,
          prodUrl,
          failedStep: 'deploy',
          completedSteps: [...completedSteps, deployResult],
          error: (deployResult.stderr || deployResult.stdout).trim().slice(0, 500),
          retryCommand: `joripspace deployments --project ${project} --json 으로 상태 확인 후 workflow_dispatch로 재실행하세요.`,
        };
      }
    }
  }

  const targetUrl = deployment.url || prodUrl;
  const smoke = await runSmokeChecks(targetUrl, smokePaths, fetchImpl);
  const smokeOk = smoke.every((s) => s.ok);

  return {
    ok: smokeOk,
    status: smokeOk ? 'deployed' : 'smoke_failed',
    project,
    prodUrl: targetUrl,
    deploymentId: deployment.deployment_id,
    recoveredFromHistory: Boolean(deployment.recoveredFromHistory),
    completedSteps,
    smoke,
    failedStep: smokeOk ? null : 'smoke-check',
  };
}

async function main() {
  const cwd = process.cwd();
  const project = process.env.JORIPSPACE_PROJECT || readFileSync('.joripspace/project', 'utf8').trim();
  const prodUrl = process.env.PROD_URL || `https://${project}.joripspace.run`;
  const siteCommit = spawnSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).stdout.trim() || 'unknown';
  const metaPath = '.joripspace/cms-template.json';
  const cmsCommit = existsSync(metaPath)
    ? (JSON.parse(readFileSync(metaPath, 'utf8')).sourceCommit || 'unknown').slice(0, 7)
    : 'unknown';
  const label = `ci-${siteCommit}-cms-${cmsCommit}`;
  const preDeploySteps = [];
  if (process.env.RUN_ASSETS_UPLOAD === 'true') {
    preDeploySteps.push({ name: 'assets:upload', command: 'npm run assets:upload' });
  }
  preDeploySteps.push({ name: 'build', command: 'npm run build' });

  const result = await executeDeployPipeline({
    cwd,
    project,
    prodUrl,
    preDeploySteps,
    deployCommand: 'npx --yes @joripspace/cli@latest deploy --cwd . --dir dist --entrypoint worker.js',
    smokePaths: JSON.parse(process.env.SMOKE_PATHS || '[{"path":"/","expectedStatus":[200]},{"path":"/api/cms/v1/site","expectedStatus":[200]}]'),
    label,
    migrationApproved: process.env.MIGRATION_APPROVED === 'true',
  });

  console.log(JSON.stringify({ cmsCommit, siteCommit, ...result }, null, 2));

  if (process.env.GITHUB_STEP_SUMMARY) {
    const summary = [
      `## JoripSpace 운영 배포 결과 (\`${project}\`)`,
      '',
      `- **상태**: \`${result.status}\``,
      `- **원본 CMS 커밋**: \`${cmsCommit}\``,
      `- **사이트 커밋**: \`${siteCommit}\``,
      `- **JoripSpace 배포 ID**: \`${result.deploymentId || '-'}\`${result.recoveredFromHistory ? ' (응답 유실 후 배포 기록 조회로 복구 확인)' : ''}`,
      `- **운영 URL**: ${result.prodUrl}`,
      ...(result.smoke?.length
        ? ['', '### 운영 스모크 확인', ...result.smoke.map((s) => `- ${s.ok ? '✅' : '❌'} \`${s.path}\` → HTTP ${s.status}`)]
        : []),
      ...(result.failedStep ? ['', `- **실패/보류 단계**: \`${result.failedStep}\``, `- **재실행 안내**: ${result.retryCommand}`] : []),
    ].join('\n');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  }

  if (!result.ok) {
    process.exitCode = result.status === 'held_for_db_migration' ? 2 : 1;
  }
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isCli) {
  await main();
}
