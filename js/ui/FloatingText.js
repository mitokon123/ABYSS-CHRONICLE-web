/**
 * FloatingText.js
 * 浮かび上がって消える文字の演出。ダメージ表示などに使う。
 *
 * ▼ 動き
 *   出た瞬間は大きく、すぐ元の大きさに戻る（弾ける感じ）
 *   最初は速く上へ、だんだんゆっくりになる
 *   横へわずかに流れる
 *   終盤で薄くなって消える
 *
 * ▼ 数字のうしろの絵（backdrop。1.9.0）
 *   params.backdrop に { damage: "crack", … } と書くと、その種類（spawn の kind）の文字のうしろに絵を敷く。
 *   書いていない種類は文字だけ。型は下の BACKDROPS、色は backdropColor。
 *   絵が画面の上で切れないように、上の端に近い文字は昇る高さを抑え、足りなければ少し下から出す。
 *   全部の絵を先に描いてから文字を描くので、続けて当たっても前の数字は隠れない
 *
 * 戦闘に限らず使えるよう、位置と文字列だけを受け取る作りにしている。
 * 見た目や時間は data/ui.js から渡す設定で決まる。
 */
(function (NS) {
  "use strict";

  /**
   * @param {object} params popup の設定
   * @param {MyGame.Random} [random] 散らばり方に使う
   */
  function FloatingText(params, random) {
    this.params = params || {};
    this.random = random || new NS.Random();
    this.items = [];
  }

  /**
   * 文字を1つ浮かべる。
   * @param {number} x 中心のX
   * @param {number} y 開始のY
   * @param {string} text 表示する文字
   * @param {object} [options] { color, font, spread, kind, backdropColor }
   *   spread に false を渡すと左右に散らさない
   */
  FloatingText.prototype.spawn = function (x, y, text, options) {
    options = options || {};
    var p = this.params;

    // 同じ相手に続けて出しても重ならないよう、左右へ少し散らす
    var spreadX = (options.spread === false) ? 0 : (p.spreadX || 0);
    var offsetX = spreadX ? (this.random.next() * 2 - 1) * spreadX : 0;
    var driftX = (p.driftX || 0) * (this.random.next() * 2 - 1);

    // 同じ場所にまだ前の文字が残っていたら（二連斬りのように続けて当たったとき）、
    // 右・少し下へずらして重ねない（前の文字は上へ昇っていくので、下にずらすと離れる。
    // 上の段の敵は画面の上端に近く、上へずらすと切れてしまう）。2つ目・3つ目と段をずらしていく
    var stack = 0;
    var duration = p.duration || 700;
    for (var i = 0; i < this.items.length; i++) {
      var it = this.items[i];
      if (Math.abs(it.baseX - x) < 40 && Math.abs(it.baseY - y) < 40 && it.elapsed < duration * 0.8) {
        stack = Math.max(stack, it.stack + 1);
      }
    }

    var rise = p.rise || 30;
    var kind = options.kind || "damage";
    var font = options.font || "20px monospace";
    var startY = y + stack * (p.stackY === undefined ? 14 : p.stackY);
    var backdrop = this._backdropOf(kind);
    if (backdrop) {
      // 絵の上の端から画面の上の端まで、どれだけ空いているか
      var room = startY - fontSize(font) * (0.34 + (backdrop.top || 1) * (p.backdropScale || 1)) - 2;
      rise = Math.min(rise, Math.max(p.minRise || 0, room));
      startY += Math.max(0, rise - room);
    }

    this.items.push({
      baseX: x,
      baseY: y,
      stack: stack,
      x: x + offsetX + stack * (p.stackX === undefined ? 30 : p.stackX),
      y: startY,
      rise: rise,
      driftX: driftX,
      text: text,
      color: options.color || "#ffffff",
      font: font,
      kind: kind,
      backdropColor: options.backdropColor || options.color || "#ffffff",
      seed: Math.floor(this.random.next() * 1000),
      elapsed: 0
    });
  };

  /** その種類の文字のうしろに敷く絵（無ければ undefined） */
  FloatingText.prototype._backdropOf = function (kind) {
    return BACKDROPS[(this.params.backdrop || {})[kind]];
  };

  /** "20px monospace" → 20 */
  function fontSize(font) {
    return parseInt((/(\d+)px/.exec(font) || [0, 20])[1], 10);
  }

  /** 表示中の文字があるか（演出の待ち合わせに使う） */
  FloatingText.prototype.isActive = function () {
    return this.items.length > 0;
  };

  FloatingText.prototype.clear = function () {
    this.items = [];
  };

  /**
   * 時間を進める。表示時間を過ぎたものは消す。
   * @param {number} dt 経過ミリ秒
   */
  FloatingText.prototype.update = function (dt) {
    var duration = this.params.duration || 700;

    for (var i = this.items.length - 1; i >= 0; i--) {
      this.items[i].elapsed += dt;
      if (this.items[i].elapsed >= duration) this.items.splice(i, 1);
    }
  };

  FloatingText.prototype.render = function (ctx) {
    var p = this.params;
    var duration = p.duration || 700;
    var popScale = p.popScale || 1;
    var popTime = p.popTime || 0.15;
    var fadeStart = p.fadeStart === undefined ? 0.7 : p.fadeStart;

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    // 1周目でうしろの絵、2周目で文字を描く
    for (var n = p.backdrop ? 0 : this.items.length; n < this.items.length * 2; n++) {
      var item = this.items[n % this.items.length];
      var backdrop = this._backdropOf(item.kind);
      if (n < this.items.length && !backdrop) continue;
      var progress = Math.min(1, item.elapsed / duration);

      // 最初は速く、だんだんゆっくり上がる
      var eased = 1 - (1 - progress) * (1 - progress);
      var x = item.x + item.driftX * eased;
      var y = item.y - item.rise * eased;

      // 出た瞬間だけ大きく見せる
      var scale = 1;
      if (progress < popTime) {
        scale = popScale - (popScale - 1) * (progress / popTime);
      }

      // 終盤で薄くする
      ctx.globalAlpha = (progress < fadeStart)
        ? 1
        : Math.max(0, 1 - (progress - fadeStart) / (1 - fadeStart));

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.font = item.font;

      if (n < this.items.length) {
        // 絵だけを、文字の真ん中を中心に少し縮める（backdropScale。文字の大きさはそのまま）
        var size = fontSize(item.font), shrink = p.backdropScale || 1, cy = -size * 0.34;
        ctx.translate(0, cy * (1 - shrink));
        ctx.scale(shrink, shrink);
        backdrop(ctx, item, { w: ctx.measureText(item.text).width, h: size, cy: cy });
        ctx.restore();
        continue;
      }

      // 背景に紛れないよう縁取りする
      if (p.outlineColor) {
        ctx.lineWidth = 4;
        ctx.strokeStyle = p.outlineColor;
        ctx.strokeText(item.text, 0, 0);
      }
      // 塗りの絵のように、文字の色を決めてある型はそれを使う
      ctx.fillStyle = (backdrop && backdrop.textColor) || item.color;
      ctx.fillText(item.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  // ---- 数字のうしろの絵（1.9.0。作者が見本から選んだもの） ----
  // どれも原点＝文字の中心（下の線）で描く。m … { w: 文字の幅, h: 文字の高さ, cy: 文字の真ん中の高さ }
  // top … 文字の真ん中から絵の上の端までの高さ（文字の高さの何倍か）。画面の上で切れないように、昇る高さを決めるのに使う

  var INK = "#0b0f1a";

  /** 同じ文字にはいつも同じ形（0〜1）。毎フレーム形が変わらないように、乱数でなく種から作る */
  function wobble(seed, i) {
    var v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  /** 出てから ms ミリ秒で 0 → 1（はじめ速く、だんだんゆっくり） */
  function ease(item, ms) { var t = Math.min(1, item.elapsed / ms); return 1 - (1 - t) * (1 - t); }

  /** とげのある輪。rx・ry は外側の半径、dip はへこみの深さ（0〜1） */
  function spikes(ctx, cy, rx, ry, count, dip, seed) {
    ctx.beginPath();
    for (var i = 0; i < count * 2; i++) {
      var a = Math.PI * i / count - Math.PI / 2;
      var r = (i % 2 === 0) ? 0.9 + wobble(seed, i) * 0.22 : dip + wobble(seed, i) * 0.08;
      ctx[i === 0 ? "moveTo" : "lineTo"](Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r);
    }
    ctx.closePath();
  }

  /** 数字の下に敷く、暗いぼかし（線だけの絵でも数字が読めるように） */
  function shade(ctx, m, rx, ry, color, alpha) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(0, m.cy);
    ctx.scale(1, ry / rx);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, color); g.addColorStop(0.6, color); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function leaf(ctx, x, y, angle, len, color) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-len * 0.4, -len * 0.5, 0, -len);
    ctx.quadraticCurveTo(len * 0.4, -len * 0.5, 0, 0);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = "#0c2a22"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }

  var BACKDROPS = {
    /** ひび割れ（ダメージ）。中心から外へ、折れ曲がったひびが走る */
    crack: function (ctx, item, m) {
      var rx = m.w / 2 + 22, ry = m.h * 1.3, t = ease(item, 160), count = 8;
      for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? item.backdropColor : INK;
        ctx.lineWidth = pass ? 2.2 : 5.2;
        ctx.beginPath();   // 8本を1回で引く（1本ずつ引くより軽い）
        for (var i = 0; i < count; i++) {
          var a = Math.PI * 2 * (i + wobble(item.seed, i) * 0.5) / count;
          for (var k = 0; k <= 3; k++) {
            var d = 0.3 + 0.28 * k * t, bend = k ? (wobble(item.seed, i * 7 + k) - 0.5) * 0.55 : 0;
            ctx[k ? "lineTo" : "moveTo"](Math.cos(a + bend) * rx * d, m.cy + Math.sin(a + bend) * ry * d);
          }
        }
        ctx.stroke();
      }
      ctx.fillStyle = item.backdropColor;
      spikes(ctx, m.cy, rx * 0.8, ry * 0.74, 8, 0.78, item.seed); ctx.fill();
      ctx.fillStyle = "#1d0f18";
      spikes(ctx, m.cy, rx * 0.8 - 3, ry * 0.74 - 3, 8, 0.78, item.seed); ctx.fill();
    },

    /** 輝く星（クリティカル）。縦横に光がのびる */
    star: function (ctx, item, m) {
      var t = ease(item, 150), rx = m.w / 2 + 16;
      function star(lx, ly, dip, color) {
        ctx.beginPath();
        for (var i = 0; i < 16; i++) {
          var a = Math.PI * i / 8 - Math.PI / 2;
          var r = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.66 : dip;
          ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * lx * r, m.cy + Math.sin(a) * ly * r);
        }
        ctx.closePath(); ctx.fillStyle = color; ctx.fill();
      }
      var lx = rx + 12 + 22 * t, ly = m.h * 0.98 + 8 + 14 * t;
      star(lx + 5, ly + 5, 0.54, INK);
      star(lx, ly, 0.52, item.backdropColor);
      star(lx - 11, ly - 9, 0.56, "#e8542a");
      shade(ctx, m, rx, m.h * 0.98, "rgba(46,14,16,0.98)", 1);
    },

    /** 光と葉（回復）。丸い光に、左右から葉が開き、「＋」が昇る */
    leafRing: function (ctx, item, m) {
      var base = ctx.globalAlpha, rx = m.w / 2 + 17, ry = m.h * 0.9, t = ease(item, 160), i;
      ctx.globalAlpha = base * 0.35; ctx.strokeStyle = item.backdropColor; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(0, m.cy, rx + 3.5, ry + 3.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = base;
      ctx.fillStyle = "rgba(10,34,28,0.9)";
      ctx.beginPath(); ctx.ellipse(0, m.cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.stroke();
      [-1, 1].forEach(function (side) {
        for (var k = 0; k < 3; k++) {
          leaf(ctx, side * (rx - 6 + k * 3), m.cy + ry * 0.75 - k * ry * 0.52, side * (1.2 - k * 0.4) * t, 8 + 8 * t, item.backdropColor);
        }
      });
      // 葉と重ならないよう、外側と上のふちを昇る
      var spots = [[-1.42, 0.5, 3], [1.4, 0.1, 4], [-0.5, -1.0, 3], [0.62, -1.15, 4]];
      ctx.fillStyle = "#bff5d4";
      for (i = 0; i < spots.length; i++) {
        var x = Math.round(spots[i][0] * rx), arm = spots[i][2];
        var y = Math.round(m.cy + spots[i][1] * ry - item.elapsed * (0.02 + wobble(item.seed, i) * 0.015));
        ctx.fillRect(x - arm, y, arm * 2 + 2, 2);
        ctx.fillRect(x, y - arm, 2, arm * 2 + 2);
      }
    },

    /** 風（MISS）。うしろが流れてちぎれた塗りと、上下を抜ける風の線 */
    gust: function (ctx, item, m) {
      var rx = m.w / 2 + 15, slide = ease(item, 260) * 10;
      ctx.translate(slide - 5, 0);
      [[3, INK], [0, item.backdropColor]].forEach(function (s) {
        var g = s[0];
        ctx.fillStyle = s[1];
        ctx.beginPath();
        ctx.moveTo(rx + g, m.cy);
        ctx.quadraticCurveTo(rx * 0.8, m.cy - m.h * 0.75 - g, 0, m.cy - m.h * 0.7 - g);
        ctx.lineTo(-rx - 16 - g, m.cy - m.h * 0.5 - g * 0.5);
        ctx.lineTo(-rx + 4 - g, m.cy - m.h * 0.12);
        ctx.lineTo(-rx - 8 - g, m.cy + m.h * 0.22);
        ctx.lineTo(-rx + 10 - g, m.cy + m.h * 0.4);
        ctx.lineTo(-rx + 2, m.cy + m.h * 0.68 + g);
        ctx.quadraticCurveTo(rx * 0.8, m.cy + m.h * 0.75 + g, rx + g, m.cy);
        ctx.fill();
      });
      ctx.lineCap = "round";
      [[INK, 6], ["#aab6d3", 3]].forEach(function (s) {
        ctx.strokeStyle = s[0]; ctx.lineWidth = s[1];
        [[-0.86, -0.5, 0.9], [0.9, -1, 0.35], [1.14, -0.1, 0.95]].forEach(function (l) {
          var y = m.cy + m.h * l[0], w = rx + 4;
          ctx.beginPath();
          ctx.moveTo(w * l[1] + slide, y);
          ctx.quadraticCurveTo(0, y - 3, w * l[2] + slide, y);
          ctx.stroke();
        });
      });
    },

    /** はじく盾（効かない）。盾のてかりと、上へはじけた火花 */
    shield: function (ctx, item, m) {
      var base = ctx.globalAlpha, t = ease(item, 200), r = m.w / 2 + 22, i;
      ctx.fillStyle = "#efe8ff";
      for (i = 0; i < 5; i++) {
        var a = -Math.PI * (0.12 + 0.76 * i / 4), d = r * (0.8 + 0.5 * t);
        ctx.save();
        ctx.translate(Math.cos(a) * d, m.cy + Math.sin(a) * d * 0.95); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(-5, -1.8); ctx.lineTo(6, 0); ctx.lineTo(-5, 1.8); ctx.fill();
        ctx.restore();
      }
      [[3, INK], [1, item.backdropColor], [-3, "#33285a"]].forEach(function (s) {
        var w = Math.max(17, m.w / 2 + 10) + s[0], h = m.h * 0.95 + s[0];
        ctx.beginPath();
        ctx.moveTo(0, m.cy - h);
        ctx.lineTo(w, m.cy - h * 0.66);
        ctx.quadraticCurveTo(w, m.cy + h * 0.6, 0, m.cy + h * 1.15);
        ctx.quadraticCurveTo(-w, m.cy + h * 0.6, -w, m.cy - h * 0.66);
        ctx.closePath();
        ctx.fillStyle = s[1]; ctx.fill();
      });
      ctx.save(); ctx.clip();
      ctx.globalAlpha = base * 0.35; ctx.fillStyle = item.backdropColor;
      ctx.beginPath();
      ctx.moveTo(-16, m.cy - 30); ctx.lineTo(-4, m.cy - 30); ctx.lineTo(-16, m.cy + 30); ctx.lineTo(-28, m.cy + 30);
      ctx.fill();
      ctx.restore();
    },

    /** 昇る泡（毒などのターン終わりのダメージ）。もこもこした線の泡から、小さな泡が昇る */
    bubbles: function (ctx, item, m) {
      var rx = m.w / 2 + 18, ry = m.h * 0.98, n = 8, i;
      shade(ctx, m, rx - 2, m.h * 0.8, "rgba(14,30,12,0.95)", 0.6);
      ctx.beginPath();
      for (i = 0; i <= n; i++) {
        var a = Math.PI * 2 * i / n - 0.4, mid = a - Math.PI / n;
        var px = Math.cos(a) * rx * 0.9, py = m.cy + Math.sin(a) * ry * 0.78;
        if (i === 0) { ctx.moveTo(px, py); continue; }
        var out = 1.16 + wobble(item.seed, i) * 0.24;
        ctx.quadraticCurveTo(Math.cos(mid) * rx * out, m.cy + Math.sin(mid) * ry * out, px, py);
      }
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(11,15,26,0.85)"; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = item.backdropColor; ctx.lineWidth = 2; ctx.stroke();
      for (i = 0; i < 5; i++) {
        var x = (wobble(item.seed, i + 3) * 2 - 1) * rx * 1.15;
        var y = m.cy - m.h * 0.7 - wobble(item.seed, i + 12) * 8 - item.elapsed * 0.022 * (1 + wobble(item.seed, i + 20));
        ctx.beginPath(); ctx.arc(x, y, 2 + wobble(item.seed, i) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
        ctx.strokeStyle = item.backdropColor; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }
  };
  /** 切り傷（裂傷）。斜めの深い傷と、落ちる血のしずく */
  BACKDROPS.gash = function (ctx, item, m) {
    var half = m.w / 2 + 25, t = ease(item, 130), i;
    ctx.save();
    ctx.translate(0, m.cy);
    ctx.rotate(-0.3);
    [[m.h * 1.2 + 4, INK, 3], [m.h * 1.2, item.backdropColor, 0], [m.h * 0.78, "#2c0a12", -8]].forEach(function (s) {
      var x0 = -half - s[2], x1 = -half + half * 2 * t + s[2];
      if (x1 <= x0) return;
      ctx.beginPath();
      ctx.moveTo(x0, 2);
      ctx.quadraticCurveTo((x0 + x1) / 2 - 6, -s[0], x1, -1);
      ctx.quadraticCurveTo((x0 + x1) / 2 + 6, s[0], x0, 2);
      ctx.fillStyle = s[1]; ctx.fill();
    });
    ctx.restore();
    for (i = 0; i < 4; i++) {
      var x = (i - 1.5) / 1.5 * half * 0.6, fall = Math.max(0, item.elapsed - 90 - i * 40) * (0.035 + wobble(item.seed, i) * 0.02);
      if (fall > 0) drop(ctx, x, m.cy + m.h * 0.62 - x * 0.28 + fall, 2.4 + wobble(item.seed, i + 4) * 1.8, item.backdropColor, 1.2);
    }
  };

  /** しずく。r … 丸い部分の半径、edge … 暗いふちの太さ */
  function drop(ctx, x, y, r, fill, edge) {
    [[r + (edge || 0), INK], [r, fill]].forEach(function (s) {
      var q = s[0];
      ctx.beginPath();
      ctx.moveTo(x, y - q * 1.9);
      ctx.bezierCurveTo(x + q * 0.5, y - q * 1.1, x + q, y - q * 0.6, x + q, y);
      ctx.arc(x, y, q, 0, Math.PI);
      ctx.bezierCurveTo(x - q, y - q * 0.6, x - q * 0.5, y - q * 1.1, x, y - q * 1.9);
      ctx.fillStyle = s[1]; ctx.fill();
    });
  }

  /** 4つの角の、きらめく星 */
  function sparkle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }

  /** 横長の水晶の形。g … 外へ広げる量 */
  function gem(ctx, w, h, g) {
    ctx.beginPath();
    ctx.moveTo(-w - g * 1.4, 0);
    ctx.lineTo(-w * 0.66 - g * 0.5, -h - g); ctx.lineTo(w * 0.66 + g * 0.5, -h - g);
    ctx.lineTo(w + g * 1.4, 0);
    ctx.lineTo(w * 0.66 + g * 0.5, h + g); ctx.lineTo(-w * 0.66 - g * 0.5, h + g);
    ctx.closePath();
  }
  function gemBody(ctx, w, h, color, dark) {
    var base = ctx.globalAlpha;
    gem(ctx, w, h, 4); ctx.fillStyle = INK; ctx.fill();
    gem(ctx, w, h, 1.5); ctx.fillStyle = color; ctx.fill();
    gem(ctx, w, h, -1.5); ctx.fillStyle = dark; ctx.fill();
    // 水晶の面
    ctx.save(); ctx.clip();
    ctx.globalAlpha = base * 0.3; ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w * 0.66, -h); ctx.lineTo(-w * 0.42, 0); ctx.lineTo(-w * 0.66, h); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-w * 0.1, -h); ctx.lineTo(w * 0.3, -h); ctx.lineTo(w * 0.05, h); ctx.lineTo(-w * 0.35, h); ctx.fill();
    ctx.restore();
  }

  /** 水晶（PPが戻った）。きらめきが昇る */
  BACKDROPS.crystal = function (ctx, item, m) {
    var w = m.w / 2 + 17, h = m.h * 0.82;
    ctx.save(); ctx.translate(0, m.cy); gemBody(ctx, w, h, item.backdropColor, "#0f2c3c"); ctx.restore();
    ctx.fillStyle = "#e6faff";
    [[-0.95, -0.7, 5], [0.82, -1.15, 6], [0.1, -1.35, 4], [1.15, 0.3, 4]].forEach(function (p, i) {
      sparkle(ctx, p[0] * w, m.cy + p[1] * h - item.elapsed * (0.014 + wobble(item.seed, i) * 0.014), p[2]);
    });
  };

  /** 割れた水晶（PPが減った）。まん中で割れて、かけらが落ちる */
  BACKDROPS.crystalBreak = function (ctx, item, m) {
    var w = m.w / 2 + 17, h = m.h * 0.82, t = ease(item, 260), i;
    var zig = [[0.32, -1.3], [0.16, -0.55], [0.36, -0.05], [0.14, 0.45], [0.3, 1.3]];
    [-1, 1].forEach(function (side) {
      ctx.save();
      ctx.translate(side * (1 + 2.5 * t), m.cy + (side > 0 ? 3.5 * t : 0));
      ctx.rotate(side * 0.05 * t);
      // 割れ目のこちら側だけを描く
      ctx.beginPath();
      ctx.moveTo(side * (w + 30), -h * 2);
      for (var k = 0; k < zig.length; k++) ctx.lineTo(zig[k][0] * w, zig[k][1] * h);
      ctx.lineTo(side * (w + 30), h * 2);
      ctx.closePath(); ctx.clip();
      gemBody(ctx, w, h, item.backdropColor, "#171d33");
      ctx.beginPath();
      for (k = 0; k < zig.length; k++) ctx[k ? "lineTo" : "moveTo"](zig[k][0] * w, zig[k][1] * h);
      ctx.strokeStyle = item.backdropColor; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    });
    for (i = 0; i < 5; i++) {
      var x = w * (0.28 + (wobble(item.seed, i) - 0.5) * 1.5 * t), y = m.cy + h * (0.8 - wobble(item.seed, i + 6) * 0.4) + item.elapsed * (0.03 + wobble(item.seed, i + 9) * 0.035);
      var s = 3 + wobble(item.seed, i + 3) * 2.5;
      ctx.save(); ctx.translate(x, y); ctx.rotate(wobble(item.seed, i + 12) * 6 + item.elapsed * 0.004);
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, s * 0.6); ctx.lineTo(-s * 0.7, s * 0.5); ctx.closePath();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = item.backdropColor; ctx.fill();
      ctx.restore();
    }
  };

  BACKDROPS.crack.top = 1.5;
  BACKDROPS.gash.top = 1.2;
  BACKDROPS.crystal.top = 1.6;
  BACKDROPS.crystalBreak.top = 1.1;
  BACKDROPS.star.top = 1.9;
  BACKDROPS.leafRing.top = 1.5;
  BACKDROPS.gust.top = 1.1;
  BACKDROPS.shield.top = 1.9;
  BACKDROPS.bubbles.top = 1.9;
  // 塗りの上は白い文字にする（書いていなければ styles の color）
  BACKDROPS.gust.textColor = "#ffffff";
  FloatingText.BACKDROPS = BACKDROPS;

  NS.FloatingText = FloatingText;
})(window.MyGame);
