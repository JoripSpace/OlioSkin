import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { gitOrThrow, syncSingleConsumer } from '../scripts/sync-consumers.mjs';
import { executeDeployPipeline } from '../scripts/ci-deploy.mjs';

function initRepo(dir, files) {
  mkdirSync(dir, { recursive: true });
  gitOrThrow(dir, ['init', '-b', 'main']);
  gitOrThrow(dir, ['config', 'user.name', 'Test User']);
  gitOrThrow(dir, ['config', 'user.email', 'test@example.com']);
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content, 'utf8');
  }
  gitOrThrow(dir, ['add', '-A']);
  gitOrThrow(dir, ['commit', '-m', 'init']);
  return gitOrThrow(dir, ['rev-parse', 'HEAD']);
}

function commitFiles(dir, files, message) {
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(dir, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content, 'utf8');
  }
  gitOrThrow(dir, ['add', '-A']);
  gitOrThrow(dir, ['commit', '-m', message]);
  return gitOrThrow(dir, ['rev-parse', 'HEAD']);
}

const baseManifest = JSON.stringify({
  version: 2,
  ownership: {
    managedPaths: ['src/admin/**', 'migrations/**'],
    projectOwnedPaths: ['frontend/**', 'cms/cms.config.ts', 'cms/extensions/**', 'src/index.ts'],
    generatedPaths: ['cms/generated/**'],
  },
}, null, 2);

test('1) 같은 원본 커밋 재실행 시 중복 변경·커밋 없이 up_to_date 반환', () => {
  const root = mkdtempSync(join(tmpdir(), 'cms-sync-idempotent-'));
  try {
    const sourceDir = join(root, 'source');
    const consumerDir = join(root, 'consumer');
    const baseSha = initRepo(sourceDir, {
      'src/admin/ui.ts': 'export const version = 1;\n',
      'frontend/home.ts': 'export const home = "cms";\n',
    });
    const nextSha = commitFiles(sourceDir, {
      'src/admin/ui.ts': 'export const version = 2;\n',
      'frontend/home.ts': 'export const home = "cms-v2";\n',
    }, 'feat: update admin ui');

    initRepo(consumerDir, {
      'template.manifest.json': baseManifest,
      '.joripspace/cms-template.json': JSON.stringify({ sourceCommit: baseSha }),
      'src/admin/ui.ts': 'export const version = 1;\n',
      'frontend/home.ts': 'export const home = "custom-site";\n',
    });

    const consumer = {
      id: 'site-a',
      name: 'Site A',
      repo: 'org/site-a',
      joripspaceProject: 'site-a',
      manifestPath: 'template.manifest.json',
      metadataPath: '.joripspace/cms-template.json',
      bridgeFiles: ['src/index.ts'],
      checks: [],
    };

    const first = syncSingleConsumer({ sourceRepoDir: sourceDir, consumer, consumerDir, targetSha: nextSha });
    assert.equal(first.status, 'synced');
    assert.deepEqual(first.appliedManaged, ['src/admin/ui.ts']);
    assert.deepEqual(first.skippedProjectOwned, ['frontend/home.ts']);
    assert.equal(readFileSync(join(consumerDir, 'frontend/home.ts'), 'utf8'), 'export const home = "custom-site";\n');
    assert.equal(JSON.parse(readFileSync(join(consumerDir, '.joripspace/cms-template.json'), 'utf8')).sourceCommit, nextSha);

    // 같은 커밋 재실행
    const second = syncSingleConsumer({ sourceRepoDir: sourceDir, consumer, consumerDir, targetSha: nextSha });
    assert.equal(second.status, 'up_to_date');
    assert.equal(second.reason, 'already_at_target_commit');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('2) 프로젝트별 커스텀 코드 충돌 시 해당 사이트만 멈추고 충돌 파일을 보고하며, 다른 사이트는 정상 진행', () => {
  const root = mkdtempSync(join(tmpdir(), 'cms-sync-conflict-'));
  try {
    const sourceDir = join(root, 'source');
    const conflictConsumerDir = join(root, 'consumer-conflict');
    const cleanConsumerDir = join(root, 'consumer-clean');

    const baseSha = initRepo(sourceDir, {
      'src/admin/ui.ts': 'export const label = "v1";\n',
    });
    const nextSha = commitFiles(sourceDir, {
      'src/admin/ui.ts': 'export const label = "v2";\n',
    }, 'feat: update label to v2');

    initRepo(conflictConsumerDir, {
      'template.manifest.json': baseManifest,
      '.joripspace/cms-template.json': JSON.stringify({ sourceCommit: baseSha }),
      'src/admin/ui.ts': 'export const label = "custom-override";\n',
    });
    initRepo(cleanConsumerDir, {
      'template.manifest.json': baseManifest,
      '.joripspace/cms-template.json': JSON.stringify({ sourceCommit: baseSha }),
      'src/admin/ui.ts': 'export const label = "v1";\n',
    });

    const resConflict = syncSingleConsumer({
      sourceRepoDir: sourceDir,
      consumer: { id: 'conflict-site', name: '충돌 사이트', repo: 'org/c', joripspaceProject: 'c', checks: [] },
      consumerDir: conflictConsumerDir,
      targetSha: nextSha,
    });
    assert.equal(resConflict.status, 'conflict');
    assert.equal(resConflict.conflicts.length, 1);
    assert.equal(resConflict.conflicts[0].path, 'src/admin/ui.ts');
    assert.match(resConflict.prBody, /수동 검토 필요/);
    // 충돌 시 소비 프로젝트 파일 보존(롤백)
    assert.equal(readFileSync(join(conflictConsumerDir, 'src/admin/ui.ts'), 'utf8'), 'export const label = "custom-override";\n');

    // 다른 사이트는 독립적으로 정상 완료
    const resClean = syncSingleConsumer({
      sourceRepoDir: sourceDir,
      consumer: { id: 'clean-site', name: '정상 사이트', repo: 'org/ok', joripspaceProject: 'ok', checks: [] },
      consumerDir: cleanConsumerDir,
      targetSha: nextSha,
    });
    assert.equal(resClean.status, 'synced');
    assert.equal(readFileSync(join(cleanConsumerDir, 'src/admin/ui.ts'), 'utf8').replace(/\r\n/g, '\n'), 'export const label = "v2";\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('3) 테스트 실패 시 checks_failed 상태로 차단', () => {
  const root = mkdtempSync(join(tmpdir(), 'cms-sync-check-fail-'));
  try {
    const sourceDir = join(root, 'source');
    const consumerDir = join(root, 'consumer');
    const baseSha = initRepo(sourceDir, { 'src/admin/ui.ts': 'export const a = 1;\n' });
    const nextSha = commitFiles(sourceDir, { 'src/admin/ui.ts': 'export const a = 2;\n' }, 'update a');
    initRepo(consumerDir, {
      'template.manifest.json': baseManifest,
      '.joripspace/cms-template.json': JSON.stringify({ sourceCommit: baseSha }),
      'src/admin/ui.ts': 'export const a = 1;\n',
    });

    const result = syncSingleConsumer({
      sourceRepoDir: sourceDir,
      consumer: {
        id: 'fail-check-site',
        name: '테스트 실패 사이트',
        repo: 'org/fail',
        joripspaceProject: 'fail',
        checks: ['node -e "process.exit(1)"'],
      },
      consumerDir,
      targetSha: nextSha,
      runChecks: true,
    });
    assert.equal(result.status, 'checks_failed');
    assert.equal(result.testResults[0].ok, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('4) DB 마이그레이션: 동등 마이그레이션은 재적용하지 않고, 신규 마이그레이션은 배포를 보류한다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'cms-sync-db-'));
  try {
    const sourceDir = join(root, 'source');
    const consumerEqDir = join(root, 'consumer-eq');
    const consumerNewDir = join(root, 'consumer-new');

    const baseSha = initRepo(sourceDir, { 'src/admin/ui.ts': 'export const a = 1;\n' });
    const nextSha = commitFiles(sourceDir, {
      'migrations/048_booking_extra_fields.sql': 'ALTER TABLE products ADD COLUMN extra_fields TEXT;\n',
    }, 'feat: add booking extra fields migration');

    // 이미 053_booking_extra_fields.sql 로 동등 마이그레이션이 적용된 사이트 (술빛공간 패턴)
    initRepo(consumerEqDir, {
      'template.manifest.json': baseManifest,
      '.joripspace/cms-template.json': JSON.stringify({ sourceCommit: baseSha }),
      'src/admin/ui.ts': 'export const a = 1;\n',
      'migrations/053_booking_extra_fields.sql': 'ALTER TABLE products ADD COLUMN extra_fields TEXT;\n',
    });

    const eqRes = syncSingleConsumer({
      sourceRepoDir: sourceDir,
      consumer: {
        id: 'sulbitspace-yesan',
        name: '술빛공간',
        repo: 'org/sulbit',
        joripspaceProject: 'sulbitspace-yesan',
        equivalentMigrations: { 'migrations/048_booking_extra_fields.sql': 'migrations/053_booking_extra_fields.sql' },
        checks: [],
      },
      consumerDir: consumerEqDir,
      targetSha: nextSha,
    });
    assert.equal(eqRes.status, 'synced');
    assert.equal(eqRes.newMigrations.length, 0);
    assert.equal(eqRes.skippedEquivalentMigrations.length, 1);
    assert.equal(eqRes.dbReviewRequired, false);

    // 신규 마이그레이션이 필요한 사이트
    initRepo(consumerNewDir, {
      'template.manifest.json': baseManifest,
      '.joripspace/cms-template.json': JSON.stringify({ sourceCommit: baseSha }),
      'src/admin/ui.ts': 'export const a = 1;\n',
    });
    const newRes = syncSingleConsumer({
      sourceRepoDir: sourceDir,
      consumer: { id: 'jpedu', name: 'JP Edu', repo: 'org/jpedu', joripspaceProject: 'jpedu', checks: [] },
      consumerDir: consumerNewDir,
      targetSha: nextSha,
    });
    assert.equal(newRes.status, 'synced');
    assert.deepEqual(newRes.newMigrations, ['migrations/048_booking_extra_fields.sql']);
    assert.equal(newRes.dbReviewRequired, true);
    assert.match(newRes.prBody, /적용 절차 및 복구 방법/);

    // 병합 후 배포 파이프라인: migrationApproved=false 이면 배포 보류
    gitOrThrow(consumerNewDir, ['add', '-A']);
    gitOrThrow(consumerNewDir, ['commit', '-m', 'merge sync pr']);
    const held = await executeDeployPipeline({
      cwd: consumerNewDir,
      project: 'jpedu',
      prodUrl: 'https://jpedu.joripspace.run',
      preDeploySteps: [{ name: 'build', command: 'echo build' }],
      deployCommand: 'echo deploy',
      label: 'ci-test',
      migrationApproved: false,
    });
    assert.equal(held.ok, false);
    assert.equal(held.status, 'held_for_db_migration');
    assert.equal(held.failedStep, 'db-migration-gate');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('5) 배포 실패(정적 업로드 실패 시 빌드/배포 중단) 및 응답 유실 후 배포 기록 조회 복구 검증', async () => {
  const root = mkdtempSync(join(tmpdir(), 'cms-deploy-fail-'));
  try {
    const repoDir = join(root, 'repo');
    initRepo(repoDir, { 'src/worker.ts': 'export default {};\n' });
    commitFiles(repoDir, { 'src/worker.ts': 'export default { fetch() {} };\n' }, 'update worker');

    // 5-a: assets:upload 실패 시 build와 deploy가 실행되지 않아야 함
    const executed = [];
    const failedUpload = await executeDeployPipeline({
      cwd: repoDir,
      project: 'sulbitspace-yesan',
      prodUrl: 'https://sulbitspace-yesan.joripspace.run',
      preDeploySteps: [
        { name: 'assets:upload', command: 'npm run assets:upload' },
        { name: 'build', command: 'npm run build' },
      ],
      deployCommand: 'joripspace deploy',
      label: 'ci-fail-upload',
      stepRunner: (step) => {
        executed.push(step.name);
        if (step.name === 'assets:upload') {
          return { name: step.name, command: step.command, ok: false, status: 1, stdout: '', stderr: 'R2 upload timeout' };
        }
        return { name: step.name, command: step.command, ok: true, status: 0, stdout: '{}', stderr: '' };
      },
    });
    assert.equal(failedUpload.ok, false);
    assert.equal(failedUpload.failedStep, 'assets:upload');
    assert.deepEqual(executed, ['assets:upload']);

    // 5-b: deploy 응답이 유실되었지만 deployments 기록에 이미 성공한 경우 중복 재배포 없이 복구
    const calls = [];
    const recovered = await executeDeployPipeline({
      cwd: repoDir,
      project: 'englishpt',
      prodUrl: 'https://englishpt.joripspace.run',
      preDeploySteps: [{ name: 'build', command: 'npm run build' }],
      deployCommand: 'joripspace deploy',
      label: 'ci-lost-resp',
      smokePaths: [{ path: '/', expectedStatus: [200] }],
      stepRunner: (step) => {
        calls.push(step.name);
        if (step.name === 'deploy') {
          return { name: step.name, command: step.command, ok: false, status: 1, stdout: '', stderr: 'socket hang up' };
        }
        if (step.name === 'deployments-check') {
          return {
            name: step.name,
            command: step.command,
            ok: true,
            status: 0,
            stdout: JSON.stringify({
              deployments: [{ deployment_id: 'dep_recovered_123', label: 'ci-lost-resp', status: 'success', url: 'https://englishpt.joripspace.run' }],
            }),
            stderr: '',
          };
        }
        return { name: step.name, command: step.command, ok: true, status: 0, stdout: 'ok', stderr: '' };
      },
      fetchImpl: async () => new Response('ok', { status: 200 }),
    });
    assert.equal(recovered.ok, true);
    assert.equal(recovered.status, 'deployed');
    assert.equal(recovered.deploymentId, 'dep_recovered_123');
    assert.equal(recovered.recoveredFromHistory, true);
    assert.deepEqual(calls, ['build', 'deploy', 'deployments-check']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
