export const titles = {
  'lunar-resin-prompt-v1': ['月栖', '#1d2731'],
  'shiosai-shrine': ['涨潮时分的鸟居', '#eee8da'],
  'fuji-lake': ['富士山前小湖', '#a8d4e9'],
  'hakurei-shrine': ['博丽神社微缩庭院', '#e9d9c9'],
};
export const id = process.argv[2];
if (!(id in titles)) throw new Error('Unknown scene: ' + id);

export const workDir = `works/${id === 'lunar-resin-prompt-v1' ? 'moon-lake' : id}`;
