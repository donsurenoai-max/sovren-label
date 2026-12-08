(() => {
  const get = id => document.getElementById(id);
  const encoder = new TextEncoder();
  const maxBytes = 680;
  const marker = '#label=';
  const base = new URL('./', location.href);
  let qrFile;
  let qrImageUrl;
  let installPrompt;

  function serialize(title, items) {
    const bytes = encoder.encode(JSON.stringify([title, items]));
    if (bytes.length > maxBytes) throw new Error('Список слишком длинный для одной этикетки. Сократи его или раздели на две.');
    return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }

  function deserialize(value) {
    if (!/^[\w-]{1,908}$/.test(value)) throw new Error('Invalid QR');
    const binary = atob(value.replaceAll('-','+').replaceAll('_','/'));
    if (binary.length > maxBytes) throw new Error('Invalid QR');
    const [title, items] = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary, c => c.charCodeAt(0))));
    if (typeof title !== 'string' || !title.trim() || title.length > 70 ||
        !Array.isArray(items) || !items.length || items.some(item => typeof item !== 'string' || !item.trim())) throw new Error('Invalid QR');
    return [title, items];
  }

  function display() {
    const label = location.hash.startsWith(marker);
    get('create').hidden = label;
    get('view').hidden = true;
    get('invalid').hidden = true;
    if (!label) return;
    try {
      const [title, items] = deserialize(location.hash.slice(marker.length));
      document.title = title + ' · SŌVREN LABEL';
      get('label-title').textContent = title;
      get('count').textContent = 'Записей: ' + items.length;
      get('items').replaceChildren(...items.map(item => {
        const li = document.createElement('li');
        const text = document.createElement('span');
        text.textContent = item;
        li.append(text);
        return li;
      }));
      get('view').hidden = false;
    } catch { get('invalid').hidden = false; }
  }

  function generate(url) {
    const code = qrcode(0,'M');
    code.addData(url,'Byte');
    code.make();
    const modules = code.getModuleCount();
    const scale = Math.max(4, Math.floor(570 / (modules + 8)));
    const canvas = get('qr');
    canvas.width = canvas.height = (modules + 8) * scale;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.fillStyle = '#151619';
    for (let r = 0; r < modules; r++) for (let c = 0; c < modules; c++) {
      if (code.isDark(r,c)) context.fillRect((c + 4) * scale,(r + 4) * scale,scale,scale);
    }
    const png = canvas.toDataURL('image/png');
    qrFile = new File([Uint8Array.from(atob(png.split(',')[1]), c => c.charCodeAt(0))],
      'sovren-label.png', {type:'image/png'});
    if (qrImageUrl) URL.revokeObjectURL(qrImageUrl);
    qrImageUrl = URL.createObjectURL(qrFile);
    get('qr-image').src = qrImageUrl;
    get('save-hint').textContent = 'Можно удержать QR-код и сохранить изображение.';
  }

  get('editor').addEventListener('submit', event => {
    event.preventDefault();
    get('error').hidden = true;
    try {
      const name = get('name').value.trim();
      const items = get('contents').value.split(/\r?\n/).map(entry => entry.trim()).filter(Boolean);
      if (!name || !items.length) throw new Error('Введи название и хотя бы одну запись.');
      const url = base.href + marker + serialize(name,items);
      generate(url);
      get('qr-title').textContent = name;
      get('open').href = url;
      get('result').hidden = false;
    } catch (error) {
      get('result').hidden = true;
      get('error').textContent = error.message || 'Не удалось создать QR-код.';
      get('error').hidden = false;
    }
  });
  get('save').addEventListener('click', async () => {
    if (!qrFile) return;
    if (navigator.share && navigator.canShare?.({files:[qrFile]})) {
      try {
        await navigator.share({files:[qrFile]});
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
        get('save-hint').textContent = 'Системное меню недоступно. Удержи QR-код и выбери сохранение изображения.';
      }
    }
    const link = document.createElement('a');
    link.href = qrImageUrl;
    link.download = qrFile.name;
    document.body.append(link);
    link.click();
    link.remove();
  });
  const install = get('install');
  install.hidden = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; install.hidden = false; });
  window.addEventListener('appinstalled', () => { install.hidden = true; });
  install.addEventListener('click', async () => {
    if (!installPrompt) { get('install-help').showModal(); return; }
    const prompt = installPrompt;
    installPrompt = null;
    await prompt.prompt();
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.addEventListener('hashchange',display);
  display();
})();
