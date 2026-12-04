(function () {
  'use strict';

  // ============ 本地文件解密 / 转码（纯浏览器端） ============
  const fileInput = document.getElementById('fileInput');
  const fileList = document.getElementById('fileList');

  function mimeOf(ext) {
    return (
      { mp3: 'audio/mpeg', flac: 'audio/flac', ogg: 'audio/ogg', m4a: 'audio/mp4', wav: 'audio/x-wav' }[ext] ||
      'application/octet-stream'
    );
  }

  class FileCard {
    constructor(name) {
      this.el = document.createElement('div');
      this.el.className = 'card';
      this.el.innerHTML = `<div class="c-name">${escapeHtml(name)}</div><div class="c-status note">处理中…</div><div class="c-actions"></div>`;
      this.statusEl = this.el.querySelector('.c-status');
      this.actionsEl = this.el.querySelector('.c-actions');
      fileList.appendChild(this.el);
    }
    ok(meta, ext) {
      this.statusEl.className = 'c-status ok';
      this.statusEl.textContent = `✅ ${meta}（${ext}）`;
    }
    fail(msg) {
      this.statusEl.className = 'c-status error';
      this.statusEl.textContent = '❌ ' + msg;
    }
    setStatus(t) {
      this.statusEl.textContent = t;
    }
    addDownload(label, url, filename) {
      const a = document.createElement('a');
      a.className = 'ghost';
      a.href = url;
      a.download = filename;
      a.textContent = label;
      this.actionsEl.appendChild(a);
    }
    addButton(label, fn) {
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = label;
      b.onclick = fn;
      this.actionsEl.appendChild(b);
    }
  }

  fileInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const f of files) {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      const card = new FileCard(f.name);
      try {
        const buf = await f.arrayBuffer();
        const uint8 = new Uint8Array(buf);
        let res;
        if (ext === 'ncm') {
          if (typeof window.decryptNcm !== 'function') {
            card.fail('NcmDump 库未加载');
            continue;
          }
          res = await window.decryptNcm(uint8);
        } else {
          if (typeof window.decryptQmc !== 'function') {
            card.fail('Qmc 解密库未加载');
            continue;
          }
          res = await window.decryptQmc(uint8, ext);
        }
        if (!res || !res.ok) {
          card.fail((res && res.message) || '未知错误');
          continue;
        }
        const outExt = res.ext || res.format || 'mp3';
        const meta = res.name ? `${res.name} — ${res.artist || '未知'}` : f.name.replace(/\.[^.]+$/, '');
        card.ok(meta, outExt);

        const baseName = (res.name ? `${res.name} - ${res.artist || '未知'}` : f.name.replace(/\.[^.]+$/, '')).replace(
          /[\\/:*?"<>|]/g,
          '_'
        );
        const blob = new Blob([res.audio], { type: mimeOf(outExt) });
        const url = URL.createObjectURL(blob);
        card.addDownload(`⬇ 下载 ${outExt.toUpperCase()}`, url, `${baseName}.${outExt}`);

        if (outExt !== 'mp3') {
          card.addButton('⬇ 转 MP3 下载', async () => {
            card.setStatus('转码中…（无损格式较长，请稍候，手机可能较慢）');
            try {
              const mp3 = await window.transcodeToMp3(res.audio, outExt);
              const b2 = mp3 instanceof Blob ? mp3 : new Blob([mp3], { type: 'audio/mpeg' });
              const u2 = URL.createObjectURL(b2);
              card.addDownload('⬇ MP3 已生成', u2, `${baseName}.mp3`);
              card.setStatus('✅ MP3 已生成，点击上方按钮下载');
            } catch (err) {
              card.setStatus('转码失败：' + err.message + '（可改用桌面端工具，或直接下载原格式）');
            }
          });
        }
      } catch (err) {
        card.fail('处理异常: ' + err.message);
      }
    }
    fileInput.value = '';
  });
})();
