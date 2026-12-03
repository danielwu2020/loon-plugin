/* Google / YouTube 送中检测 v1.0.0 — Loon Generic
 * 独立实现，检测思路参考 KOP-XIAO switch-check-ytb.js。
 * https://github.com/KOP-XIAO/QuantumultX/blob/master/Scripts/switch-check-ytb.js
 * 仅探测，不切换节点，不修改配置，不需要 MITM。
 */
(async function () {
  const p = (typeof $environment !== 'undefined' && $environment.params) || {};
  const node = (p.nodeInfo && p.nodeInfo.name) || p.node;
  if (typeof node !== 'string' || !node.trim()) {
    return $done({title:'Google 送中检测', content:'请从所有节点页面长按具体节点后运行。'});
  }
  const headers = {
    'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept-Language':'en-US,en;q=0.9',
    'Cache-Control':'no-cache'
  };
  function get(url) {
    return new Promise(resolve => {
      try {
        $httpClient.get({url, node, headers, timeout:8000,
          'auto-redirect':false, 'auto-cookie':false, insecure:false},
          (error, response, body) => {
            if (error || !response) return resolve({status:0, body:'', location:''});
            const h = response.headers || {};
            const key = Object.keys(h).find(k => k.toLowerCase() === 'location');
            resolve({status:Number(response.status || response.statusCode || 0),
              body:typeof body === 'string' ? body : '', location:key ? String(h[key]) : ''});
          });
      } catch (_) { resolve({status:0, body:'', location:''}); }
    });
  }
  const isRedirect = r => r.status >= 300 && r.status < 400;
  const cnRedirect = r => isRedirect(r) && /^(?:https?:)?\/\/(?:[\w-]+\.)*google\.cn(?=[:/?#]|$)/i.test(r.location);
  const statusText = r => r.status ? 'HTTP ' + r.status : '请求失败';
  const [yt, google] = await Promise.all([
    get('https://www.youtube.com/premium'),
    get('https://www.google.com/')
  ]);
  const page = yt.status === 200 && !/consent\.youtube\.com|consent\.google\.com/i.test(yt.body.slice(0, 1000));
  const regions = page ? Array.from(new Set((yt.body.match(/"GL"\s*:\s*"[A-Z]{2}"/gi) || []).map(s => s.match(/([A-Z]{2})"$/i)[1].toUpperCase()))) : [];
  const region = regions.length === 1 ? regions[0] : '';
  const cnMarker = page && /\bwww\.google\.cn\b/i.test(yt.body);
  const cnHop = cnRedirect(yt) || cnRedirect(google);
  const hkHop = isRedirect(google) && /^(?:https?:)?\/\/(?:[\w-]+\.)*google\.com\.hk(?=[:/?#]|$)/i.test(google.location);
  const googleNormal = google.status === 200 && !/sorry\/index|unusual traffic|consent\.google\.com/i.test(google.body.slice(0, 3000));
  let verdict, detail;
  if (region === 'CN' || cnHop) {
    verdict = '🔴 疑似送中'; detail = '发现 CN 地区或 google.cn 跳转';
  } else if (cnMarker) {
    verdict = '🟠 疑似送中'; detail = 'YouTube 页面出现 google.cn 标记，需复核';
  } else if (region && googleNormal) {
    verdict = '🟢 未发现送中'; detail = '本次探测未发现中国大陆标记';
  } else {
    verdict = '⚪ 无法判断'; detail = '地区缺失、冲突、跳转或请求异常，建议复测';
  }
  const flag = region ? String.fromCodePoint(...region.split('').map(c => c.charCodeAt(0)+127397))+' '+region : (regions.length ? '冲突：'+regions.join('/') : '未知');
  const lines = [verdict, '', '节点：'+node, 'YouTube 地区：'+flag,
    'YouTube 请求：'+statusText(yt),
    'Google 请求：'+statusText(google)+(cnRedirect(google)?' → google.cn':hkHop?' → google.com.hk':''),
    'CN 页面标记：'+(page?(cnMarker?'发现':'未发现'):'无法检测'), '', detail,
    '仅供参考；香港跳转本身不等于送中。'];
  console.log(lines.join('\n'));
  // htmlMessage 兼容已有 Loon 节点检测插件；同时提供 content。
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  $done({title:'Google 送中检测', content:lines.join('\n'), htmlMessage:'<div style="font-family:-apple-system; text-align:center; line-height:1.65">'+lines.map(esc).join('<br>')+'</div>'});
})().catch(e => $done({title:'Google 送中检测',content:'检测异常：'+String(e)}));
