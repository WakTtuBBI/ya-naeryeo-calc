// 소스(index.src.html, JSX) → 배포본(index.html)
// - JSX를 미리 변환(Babel 런타임 제거 → 첫 실행 빨라짐)
// - React/ReactDOM을 파일 안에 넣음(인터넷 없어도 화면 뜸)
// - manifest 링크 + 서비스워커 등록 추가
// 사용: node build.js <node_modules 경로>
const fs = require('fs'), path = require('path');
const NM = process.argv[2] || './node_modules';
const Babel = require(path.join(NM, '@babel/standalone'));
const read = p => fs.readFileSync(p, 'utf8');
const esc = s => s.replace(/<\/script/gi, '<\\/script');

let html = read(path.join(__dirname, 'index.src.html'));
const react = read(path.join(NM, 'react/umd/react.production.min.js'));
const reactDom = read(path.join(NM, 'react-dom/umd/react-dom.production.min.js'));

const m = html.match(/<script type="text\/babel">([\s\S]*?)<\/script>/);
if (!m) throw new Error('babel script not found');
const js = Babel.transform(m[1], { presets: [['react', { runtime: 'classic' }]], compact: false, comments: false }).code;

const cdn = /<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(react|react-dom|babel-standalone)\/[^"]+"><\/script>\n?/g;
if ((html.match(cdn) || []).length !== 3) throw new Error('CDN script tags changed');
html = html.replace(cdn, '');
html = html.replace('</head>',
  '<link rel="manifest" href="manifest.webmanifest" />\n' +
  '<script>' + esc(react) + '</script>\n' +
  '<script>' + esc(reactDom) + '</script>\n</head>');
html = html.replace(m[0], () =>
  '<script>\n' + esc(js) + '\n</script>\n' +
  "<script>if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))addEventListener('load',function(){navigator.serviceWorker.register('./sw.js').catch(function(){})});</script>");

fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('built index.html', (html.length / 1024).toFixed(1) + 'KB');
