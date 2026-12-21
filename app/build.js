// Bündelt das Spiel in eine Datei (die native Laufzeit kennt keine Import Maps) und legt alles nach dist/
const fs = require('fs'), path = require('path'), D = path.join(__dirname, 'dist'), R = path.join(__dirname, '..');
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'start.js')], bundle: true, format: 'esm', minify: true, target: 'es2022', outfile: path.join(D, 'tausend.js'), alias: { three: path.join(R, 'vendor/three.module.min.js') }, legalComments: 'none' });
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(D, 'index.html')); fs.cpSync(path.join(R, 'fonts'), path.join(D, 'fonts'), { recursive: true }); fs.cpSync(path.join(__dirname, 'klang'), path.join(D, 'klang'), { recursive: true });
