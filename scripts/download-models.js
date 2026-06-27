const https = require('https');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/';
const OUT_DIR = path.join(__dirname, '../client/public/models');

const MODEL_FILES = [
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model-shard1',
  'ssd_mobilenetv1_model-shard2',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model-shard1',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model-shard1',
  'face_recognition_model-shard2',
];

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

function download(filename) {
  return new Promise((resolve, reject) => {
    const dest = path.join(OUT_DIR, filename);
    if (fs.existsSync(dest)) {
      console.log(`이미 존재: ${filename}`);
      return resolve();
    }
    const file = fs.createWriteStream(dest);
    https.get(BASE_URL + filename, res => {
      res.pipe(file);
      file.on('finish', () => { file.close(); console.log(`다운로드 완료: ${filename}`); resolve(); });
    }).on('error', err => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

(async () => {
  console.log('face-api.js 모델 다운로드 시작...');
  for (const f of MODEL_FILES) {
    await download(f);
  }
  console.log('모든 모델 다운로드 완료');
})();
