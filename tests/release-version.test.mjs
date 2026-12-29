import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const {version} = JSON.parse(source('package.json'));

test('发行版本与锁文件、Windows 属性及启动清单一致', () => {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const lock = JSON.parse(source('package-lock.json'));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  const program = source('desktop/Program.cs');
  for (const name of ['AssemblyVersion', 'AssemblyFileVersion']) {
    assert.ok(program.includes(`[assembly: ${name}("${version}.0")]`), name);
  }
  const manifest = source('desktop/app.manifest');
  assert.equal(manifest.match(/<assemblyIdentity\b[^>]*\bversion="([^"]+)"/)?.[1], version + '.0');
});

test('主菜单、随包说明、GitHub 首页和 Windows 下载地址使用同一版本', () => {
  assert.ok(source('src/ui/landing.js').includes('BRASSWAKE　' + version + '</span>'));
  assert.ok(source('desktop/游玩说明.txt').split(/\r?\n/)[0].includes('BRASSWAKE　' + version + '　'));
  const readme = source('README.md');
  const zip = `Brasswake-${version}-Windows-x64.zip`;
  assert.ok(readme.includes(`**${version}**`));
  assert.ok(readme.includes(`https://github.com/Alexbao1/Brasswake/releases/download/v${version}/${zip})`));
  assert.ok(readme.includes('`' + zip + '`'));
});
