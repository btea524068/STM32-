/* 電路圖：依 lessons/*.json 的 wiring.circuits 畫成簡單 SVG。
   每種 type 一個函式，參數名照 SCHEMA。新增 type：在 C 物件裡加一個函式即可。 */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (x, y, s, cls = 'lab', anchor = 'start') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${E(s)}</text>`;
  const L = (pts, cls = 'w') => `<polyline class="${cls}" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
  const dot = (x, y) => `<circle class="dot" cx="${x}" cy="${y}" r="3.5"/>`;
  // 電阻（直/橫），中心 x,y
  const R = (x, y, v, horiz) => horiz
    ? `<rect class="sym" x="${x - 18}" y="${y - 7}" width="36" height="14" rx="2"/>${T(x, y - 12, v, 'lab2', 'middle')}`
    : `<rect class="sym" x="${x - 7}" y="${y - 18}" width="14" height="36" rx="2"/>${T(x + 14, y + 5, v, 'lab2')}`;
  const gnd = (x, y) => `<path class="sym" d="M${x - 12},${y} h24 M${x - 8},${y + 5} h16 M${x - 4},${y + 10} h8"/>`;
  const vcc = (x, y, s) => `<path class="sym" d="M${x - 10},${y} h20"/>${T(x, y - 6, s || '3.3V', 'lab2', 'middle')}`;
  // LED 朝下（陽極在上）
  const led = (x, y) => `<path class="sym" d="M${x - 10},${y - 8} h20 l-10,16 z M${x - 10},${y + 8} h20"/><path class="sym hl" d="M${x + 13},${y - 4} l8,-8 M${x + 17},${y + 2} l8,-8"/>`;
  const sw = (x, y) => `<path class="sym" d="M${x},${y - 16} v6 M${x},${y + 16} v-6 M${x},${y + 10} l-12,-18 M${x - 16},${y - 4} h-6"/>${dot(x, y - 10)}${dot(x, y + 10)}`;
  // 電晶體：圓圈 + 基極在左，c 上、e 下（npn 箭頭朝外、pnp 朝內）
  const bjt = (x, y, pnp) => `<circle class="sym" cx="${x}" cy="${y}" r="20"/><path class="sym" d="M${x - 8},${y - 12} v24 M${x - 8},${y - 5} l14,-13 v-10 M${x - 8},${y + 5} l14,13 v10"/>` +
    (pnp ? `<path class="fillsym" d="M${x - 6},${y - 7} l6,-1 l-3,5 z"/>` : `<path class="fillsym" d="M${x + 6},${y + 18} l-6,-1 l3,-5 z"/>`);
  // MCU 方塊：pins = [{name, y}]，右側出腳
  function mcu(x, y, w, h, pins, title) {
    let s = `<rect class="mcu" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${T(x + 12, y + 22, title || 'STM32', 'lab')}`;
    for (const p of pins) s += `<circle class="pin" cx="${x + w}" cy="${p.y}" r="4"/>${T(x + w - 8, p.y + 5, short(p.name, w - 20), 'lab', 'end')}`;
    return s;
  }
  function box(x, y, w, h, title, pins, side) { // pins 在左(side='l')或右
    let s = `<rect class="box" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>${T(x + w / 2, y + 20, short(title, w - 14), 'lab', 'middle')}`;
    for (const p of pins || []) {
      const px = side === 'r' ? x + w : x;
      s += `<circle class="dot" cx="${px}" cy="${p.y}" r="3.5"/>${T(side === 'r' ? px - 6 : px + 6, p.y + 5, p.name, 'lab2', side === 'r' ? 'end' : 'start')}`;
    }
    return s;
  }
  // 估字寬：中文/全形 = 字級，其他 0.6 倍；太長就截短，完整文字放到圖下方說明
  const wid = (s, fs) => [...String(s)].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2e80 ? fs : fs * 0.6), 0);
  let extra = [];
  function short(s, max, fs = 13, keep) {
    s = String(s == null ? '' : s);
    if (wid(s, fs) <= max) return s;
    if (keep !== false) extra.push(s);
    const cut = s.split(/[（(，,]/)[0].trim();
    if (cut && wid(cut, fs) <= max) return cut;
    let o = ''; for (const ch of s) { if (wid(o + ch + '…', fs) > max) break; o += ch; }
    return o + '…';
  }
  const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${E(label)}">${body}</svg>`;

  const C = {
    led(c) {
      const low = (c.active || 'low') === 'low';
      let b = mcu(10, 30, 150, 120, [{ name: c.pin, y: 110 }]);
      if (low) {
        b += vcc(330, 22, c.vcc) + L([[330, 22], [330, 40]]) + R(330, 58, c.r) + L([[330, 76], [330, 92]]) + led(330, 100) + L([[330, 108], [330, 110], [160, 110]]);
        b += T(360, 104, short(c.name || 'LED', 150)) + T(360, 124, '腳輸出 0 → 亮', 'lab2');
      } else {
        b += L([[160, 110], [250, 110]]) + R(268, 110, c.r, true) + L([[286, 110], [340, 110], [340, 118]]) + `<g transform="rotate(0)">${led(340, 126)}</g>` + L([[340, 134], [340, 150]]) + gnd(340, 150);
        b += T(370, 130, short(c.name || 'LED', 145)) + T(370, 150, '腳輸出 1 → 亮', 'lab2');
      }
      return svg(520, 170, b, 'LED 電路');
    },
    button(c) {
      let b = mcu(10, 30, 150, 120, [{ name: c.pin, y: 100 }]);
      if (c.pull === 'int') b += `<rect class="sym" x="120" y="44" width="12" height="30" rx="2" stroke-dasharray="4 3"/>` + T(20, 140, '內部上拉', 'lab2');
      b += L([[160, 100], [330, 100]]) + dot(300, 100) + L([[300, 100], [300, 112]]) + sw(300, 128) + L([[300, 144], [300, 156]]) + gnd(300, 156);
      if (c.pull === 'ext') b += vcc(300, 24) + L([[300, 24], [300, 40]]) + R(300, 58, c.r || '10kΩ') + L([[300, 76], [300, 100]]);
      b += T(340, 132, short(c.name || '按鍵', 170)) + T(340, 152, '沒按 = 1、按下 = 0', 'lab2');
      return svg(520, 175, b, '按鍵電路');
    },
    buzzer_pnp(c) {
      let b = mcu(10, 50, 150, 100, [{ name: c.pin, y: 110 }]);
      b += L([[160, 110], [220, 110]]) + R(238, 110, c.rb, true) + L([[256, 110], [282, 110]]) + bjt(298, 110, true);
      b += vcc(304, 30) + L([[304, 30], [304, 82]]) + L([[304, 138], [304, 150]]);
      b += `<rect class="sym" x="290" y="150" width="28" height="18" rx="3"/>` + T(330, 165, short(c.name || '蜂鳴器', 180)) + L([[304, 168], [304, 178]]) + gnd(304, 178);
      b += T(330, 104, c.q || 'PNP') + T(330, 124, '腳 = 0 → 導通 → 響', 'lab2');
      return svg(520, 200, b, '蜂鳴器電路');
    },
    i2c(c) {
      let b = mcu(10, 40, 150, 120, [{ name: c.scl, y: 100 }, { name: c.sda, y: 130 }]);
      b += box(380, 70, 130, 80, c.dev || 'I2C 裝置', [{ name: 'SCL', y: 100 }, { name: 'SDA', y: 130 }], 'l');
      b += L([[160, 100], [380, 100]]) + L([[160, 130], [380, 130]]) + dot(250, 100) + dot(300, 130);
      b += vcc(275, 18) + L([[250, 18], [300, 18]]) + L([[250, 18], [250, 40]]) + R(250, 58, c.r) + L([[250, 76], [250, 100]]) + L([[300, 18], [300, 40]]) + R(300, 58, '') + L([[300, 76], [300, 130]]);
      if (c.addr) b += T(380, 170, short('位址 ' + c.addr, 135, 12), 'lab2');
      return svg(520, 185, b, 'I2C 電路');
    },
    open_drain(c) {
      let b = mcu(10, 40, 150, 110, [{ name: c.pin, y: 110 }]) + T(20, 140, '開漏輸出', 'lab2');
      b += box(380, 70, 130, 70, c.dev || '裝置', [{ name: 'DATA', y: 110 }], 'l') + L([[160, 110], [380, 110]]) + dot(280, 110);
      b += vcc(280, 22) + L([[280, 22], [280, 40]]) + R(280, 58, c.r) + L([[280, 76], [280, 110]]);
      b += T(170, 132, '誰拉低線就是 0，放開時電阻拉回 1', 'lab2');
      return svg(520, 165, b, '開漏電路');
    },
    spi(c) {
      const rows = [['CS', c.cs], ['SCK', c.sck], ['MISO', c.miso], ['MOSI', c.mosi]];
      let b = mcu(10, 20, 150, 160, rows.map((r, i) => ({ name: r[1], y: 60 + i * 30 })));
      b += box(360, 30, 150, 150, c.dev || 'SPI 裝置', rows.map((r, i) => ({ name: r[0], y: 60 + i * 30 })), 'l');
      rows.forEach((r, i) => { const y = 60 + i * 30; b += L([[160, y], [360, y]]) + T(260, y - 5, r[0] === 'MISO' ? '← 資料進' : r[0] === 'MOSI' ? '資料出 →' : '', 'lab2', 'middle'); });
      return svg(520, 195, b, 'SPI 電路');
    },
    uart(c) {
      let b = mcu(10, 30, 150, 110, [{ name: 'TX ' + c.tx, y: 80 }, { name: 'RX ' + c.rx, y: 110 }]);
      b += box(360, 50, 150, 80, c.dev || '序列埠', [{ name: 'RX', y: 80 }, { name: 'TX', y: 110 }], 'l');
      b += L([[160, 80], [360, 80]]) + L([[160, 110], [360, 110]]) + T(260, 74, '送 →', 'lab2', 'middle') + T(260, 104, '← 收', 'lab2', 'middle');
      if (c.note) extra.push(c.note);
      return svg(520, 150, b, '序列埠電路');
    },
    rs485(c) {
      let b = mcu(10, 30, 140, 130, [{ name: c.tx, y: 70 }, { name: c.rx, y: 100 }, { name: c.de, y: 130 }]);
      b += box(250, 40, 130, 120, c.chip || 'RS485 晶片', [{ name: 'DI', y: 70 }, { name: 'RO', y: 100 }, { name: 'DE/RE#', y: 130 }], 'l');
      b += L([[150, 70], [250, 70]]) + L([[150, 100], [250, 100]]) + L([[150, 130], [250, 130]]);
      b += L([[380, 80], [470, 80]]) + L([[380, 120], [470, 120]]) + T(476, 85, 'A') + T(476, 125, 'B') + L([[440, 80], [440, 84]]) + R(440, 100, '', false) + L([[440, 116], [440, 120]]);
      b += T(10, 180, 'DE 高 = 送、低 = 收', 'lab2'); if (c.term) extra.push('終端：' + c.term);
      return svg(520, 192, b, 'RS485 電路');
    },
    can(c) {
      let b = mcu(10, 40, 140, 100, [{ name: c.tx, y: 80 }, { name: c.rx, y: 110 }]);
      b += box(250, 50, 130, 90, c.chip || 'CAN 收發器', [{ name: 'TXD', y: 80 }, { name: 'RXD', y: 110 }], 'l');
      b += L([[150, 80], [250, 80]]) + L([[150, 110], [250, 110]]);
      b += L([[380, 75], [470, 75]]) + L([[380, 115], [470, 115]]) + T(476, 80, 'CANH') + T(476, 120, 'CANL') + R(440, 95, '');
      if (c.term) extra.push('終端：' + c.term);
      return svg(530, 160, b, 'CAN 電路');
    },
    encoder(c) {
      const rows = [['A', c.a], ['B', c.b], ['按', c.sw]].filter(r => r[1]);
      let b = mcu(10, 20, 150, 140, rows.map((r, i) => ({ name: r[1], y: 60 + i * 32 })));
      b += box(360, 30, 150, 130, c.dev || '旋轉編碼器', rows.map((r, i) => ({ name: r[0], y: 60 + i * 32 })), 'l');
      rows.forEach((r, i) => { b += L([[160, 60 + i * 32], [360, 60 + i * 32]]); });
      extra.push('共同腳接 GND，轉動時 A/B 輪流接地');
      return svg(520, 188, b, '編碼器電路');
    },
    pot(c) {
      let b = mcu(10, 40, 150, 110, [{ name: c.pin, y: 100 }]) + T(20, 140, 'ADC 輸入', 'lab2');
      b += L([[160, 100], [300, 100]]) + `<rect class="sym" x="300" y="88" width="40" height="24" rx="3"/>` + T(320, 132, '分壓電路', 'lab2', 'middle');
      if (c.desc) extra.push(c.desc);
      return svg(520, 150, b, '可變電阻電路');
    },
    npn_out(c) {
      let b = mcu(10, 40, 150, 100, [{ name: c.pin, y: 100 }]);
      b += L([[160, 100], [210, 100]]) + R(228, 100, short(c.rb, 70, 12), true) + L([[246, 100], [282, 100]]) + bjt(298, 100, false);
      b += L([[304, 128], [304, 150]]) + gnd(304, 150) + L([[304, 72], [304, 50], [370, 50]]);
      b += box(370, 20, 150, 60, short(c.load || 'PLC 輸入', 136), [{ name: '輸入', y: 50 }], 'l');
      b += T(330, 104, short(c.q || 'NPN', 180)) + T(330, 124, '腳 = 1 → 導通 → 輸入 ON', 'lab2');
      extra.push((c.name ? c.name + '：' : '') + '開集極輸出，只會把 PLC 輸入拉到 0V，24V 由 PLC 那邊提供。' + (/2N7000/.test(c.q || '') ? '圖上畫成電晶體符號，2N7000 實際是 N 通道 MOSFET（基極＝閘極 G、集極＝汲極 D、射極＝源極 S）。' : ''));
      return svg(530, 165, b, 'NPN 開集極輸出');
    },
    opto_in(c) {
      let b = box(10, 40, 140, 90, short(c.src || '24V 訊號', 126), [{ name: '+', y: 70 }, { name: '−', y: 110 }], 'r');
      b += L([[150, 70], [180, 70]]) + R(198, 70, short(c.rin, 60, 12), true) + L([[216, 70], [250, 70], [250, 78]]) + led(250, 88) + L([[250, 96], [250, 110], [150, 110]]);
      b += `<rect class="box" x="232" y="50" width="110" height="80" rx="6" fill="none"/>` + T(287, 146, c.opto || '光耦', 'lab2', 'middle');
      b += `<path class="sym" d="M300,72 v34 M300,80 l20,-14 v-16 M300,98 l20,14 v16"/>` + L([[320, 50], [320, 40], [430, 40]]) + L([[320, 128], [320, 150]]) + gnd(320, 150);
      b += mcu(430, 20, 100, 70, [], 'STM32') + `<circle class="pin" cx="430" cy="40" r="4"/>` + T(440, 62, short(c.pin, 85), 'lab');
      if (c.pullup) { b += dot(380, 40) + L([[380, 40], [380, 54]]) + R(380, 72, '') + L([[380, 90], [380, 104]]) + `<path class="sym" d="M370,104 h20"/>` + T(380, 122, '3.3V', 'lab2', 'middle'); extra.push('上拉：' + c.pullup); }
      extra.push('外部有電 → 光耦導通 → 腳讀到 0（反相）');
      return svg(540, 170, b, '光耦輸入');
    },
    relay(c) {
      let b = mcu(10, 30, 150, 90, [{ name: c.pin, y: 80 }]);
      b += box(320, 40, 190, 80, c.module || '繼電器模組', [{ name: 'IN', y: 80 }], 'l') + L([[160, 80], [320, 80]]);
      extra.push('模組另外接 VCC / GND；觸點 COM–NO 當乾接點');
      return svg(520, 130, b, '繼電器');
    },
    ethernet(c) {
      let b = mcu(10, 30, 150, 90, [{ name: 'RMII', y: 75 }], 'STM32H563');
      b += box(240, 40, 140, 70, c.dev || 'PHY', [], 'l') + L([[160, 75], [240, 75]]) + L([[380, 75], [430, 75]]);
      b += `<rect class="box" x="430" y="55" width="60" height="40" rx="4"/>` + T(460, 81, 'RJ45', 'lab2', 'middle');
      if (c.note) extra.push(c.note);
      return svg(520, 135, b, '乙太網');
    },
    block(c) { return null; } // 用表格畫
  };

  function blockTable(c) {
    const rows = (c.items || []).map(i => `<tr><th scope="row" style="font-weight:500">${E(i.a)}</th><td>${E(i.b)}</td><td class="muted">${E(i.note || '')}</td></tr>`).join('');
    return `<div class="scroll"><table class="t"><thead><tr><th style="width:28%">接點</th><th style="width:40%">接到</th><th>說明</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  window.renderCircuit = function (c) {
    let inner = null; extra = [];
    try { if (C[c.type]) inner = C[c.type](c); } catch (e) { inner = null; }
    const ex = inner ? [...new Set(extra)].map(s => `<div class="cap">${E(s)}</div>`).join('') : '';
    if (!inner) inner = c.type === 'block' ? blockTable(c) :
      blockTable({ items: Object.keys(c).filter(k => !['type', 'caption'].includes(k)).map(k => ({ a: k, b: c[k] })) });
    return `<figure class="circ" style="margin:0">${inner}${ex}${c.caption ? `<figcaption class="cap">${E(c.caption)}</figcaption>` : ''}</figure>`;
  };
})();
