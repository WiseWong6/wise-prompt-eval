import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const directories = {
  'foodtruck-night-market': 'night-market',
  'shenzhen-voxel-night-market': 'shenzhen-voxel-night-market',
  'harukaze-station': 'harukaze-station',
  'the-last-carriage': 'the-last-carriage',
};

const ids = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(directories);
for (const id of ids) {
  if (!Object.hasOwn(directories, id)) throw Error('未知作品 ' + id);
  const result = await build({
    entryPoints: [new URL(id + '.js', import.meta.url).pathname],
    bundle: true,
    minify: true,
    write: false,
    legalComments: 'inline',
    format: 'iife',
    target: 'es2020',
    charset: 'utf8',
  });
  const template = await readFile(new URL(id + '.html', import.meta.url), 'utf8');
  const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const dest = new URL('../../works/' + directories[id] + '/index-sol.html', import.meta.url);
  await writeFile(dest, template.replace('<!--BUNDLE-->', () => '<script>\n' + script + '\n</script>'));
}
