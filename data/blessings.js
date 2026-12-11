/**
 * blessings.js
 * 「加護」＝ 階を降りるたびに選ぶ、そのラン限りの強化。
 *
 * 効果は特性・装備とまったく同じ形式で書ける（data/abilities.js の説明を参照）。
 *   statMultiplier … ステータスに倍率
 *   statBonus      … ステータスに加算
 *   damageDealt / damageTaken … 与える／受けるダメージに倍率
 *
 * id          : 識別子
 * name        : 表示名
 * description : 選ぶときに出る説明
 * weight      : 選択肢に出やすさ（大きいほど出やすい）
 * effects     : 効果の配列
 * locked      : true なら最初は選択肢に出ない。謎の商人から買うと恒久的に解放される
 * price       : 買値（locked のものだけ意味を持つ）
 * unlockedBy  : 謎の商人に並ぶ条件（locked のものだけ）。書き方は data/dungeons.js の unlockedBy と同じ。
 *               省略すると、商人が現れた時点（静寂の深層クリア）から並ぶ
 * afterEvent  : その出来事を済ませるまで謎の商人に並ばない（v1.8.0。"chronicleQualifier" ＝ クロニクル杯の予選を勝ち抜いた。
 *               写本堂と同じ印。ShopScene._buildBlessingRows）
 *
 * ▼ 効果は特性と同じ種類がすべて使える（regen / drain / firstStrike / counterStatus / undying も）。
 *   戦闘で働いたときの文には、加護の名前が出る（「スライム の 疾き初手!」）
 *
 * ▼ 加護はパーティ全員に掛かる
 *   誰に付けるかを選ばせると選択が長くなるため、全員に掛かる形にしている。
 *
 * ▼ 買える加護について
 *   静寂の深層をクリアすると、ショップに謎の商人が並ぶ。
 *   そこで買った加護は挑戦をまたいで残り、以後の選択肢に混ざるようになる。
 *   持っている加護は拠点の「加護を選ぶ」で1つずつ外せるので、
 *   買い足すほど選択肢が薄まる、ということにはならない。
 *   （買ったかどうかは Game.boughtBlessings、外したかどうかは Game.offBlessings）
 *
 *   深層を1周すると1200G前後（約20戦 × 60G）。
 *   安いものは1周で2つ買え、いちばん高い「深淵の恵み」でも1周に届く重さにしてある。
 *   装備（最高でも500G）より高いが、手が出ないほどではない、という位置。
 *
 * ★ 加護を増やすときは、このファイルに1エントリ足すだけでよい。
 */
(function (NS) {
  "use strict";

  NS.rawData.blessings = {
    fierceBeat: {
      id: "fierceBeat",
      name: "猛る鼓動",
      description: "仲間全員の攻撃が10%上がる。",
      weight: 1.0,
      effects: [ { type: "statMultiplier", stat: "attack", value: 1.1 } ]
    },

    hardHide: {
      id: "hardHide",
      name: "硬い皮",
      description: "仲間全員の防御が10%上がる。",
      weight: 1.0,
      effects: [ { type: "statMultiplier", stat: "defense", value: 1.1 } ]
    },

    swiftWind: {
      id: "swiftWind",
      name: "疾風の加護",
      description: "仲間全員の素早さが10%上がる。",
      weight: 1.0,
      effects: [ { type: "statMultiplier", stat: "speed", value: 1.1 } ]
    },

    manaVessel: {
      id: "manaVessel",
      name: "魔力の器",
      description: "仲間全員のPPが2増える。",
      weight: 0.9,
      effects: [ { type: "statBonus", stat: "pp", value: 2 } ]
    },

    sharpEdge: {
      id: "sharpEdge",
      name: "一撃の冴え",
      description: "仲間全員の与えるダメージが8%増える。",
      weight: 0.7,
      effects: [ { type: "damageDealt", value: 1.08 } ]
    },

    guardMist: {
      id: "guardMist",
      name: "守りの霧",
      description: "仲間全員の受けるダメージが8%減る。",
      weight: 0.7,
      effects: [ { type: "damageTaken", value: 0.92 } ]
    },

    // 属性の技を強める7つ（残り火の記憶・光の導き・雷鳴の呼び声・宵闇の契り・水脈の恵み・大地の響き・風のささやき）は ×1.15
    //   （v1.8.2 作者の指定「加護1.20 →1.15」。特性の同じ形は ×1.20）
    emberEcho: {
      id: "emberEcho",
      name: "残り火の記憶",
      description: "火属性の技で与えるダメージが15%増える。",
      weight: 0.5,
      effects: [ { type: "damageDealt", value: 1.15, element: "fire" } ]
    },

    lightGuide: {
      id: "lightGuide",
      name: "光の導き",
      description: "光属性の技で与えるダメージが15%増える。",
      weight: 0.5,
      effects: [ { type: "damageDealt", value: 1.15, element: "light" } ]
    },

    lastStand: {
      id: "lastStand",
      name: "背水の構え",
      description: "HPが1/4以下のとき、攻撃が30%上がる。",
      weight: 0.4,
      effects: [
        { type: "statMultiplier", stat: "attack", value: 1.30,
          condition: { hpBelow: 0.25 } }
      ]
    },

    // --- 謎の商人が売る加護（買うまで選択肢に出ない） ---
    //
    // 上の9つより一段強い。そのぶん weight は低めにして、
    // 買っても「毎回これが出る」とはならないようにしてある。

    thunderCall: {
      id: "thunderCall",
      name: "雷鳴の呼び声",
      description: "雷属性の技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      price: 300,
      effects: [ { type: "damageDealt", value: 1.15, element: "thunder" } ]
    },

    duskPact: {
      id: "duskPact",
      name: "宵闇の契り",
      description: "闇属性の技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      price: 300,
      effects: [ { type: "damageDealt", value: 1.15, element: "dark" } ]
    },

    deepVein: {
      id: "deepVein",
      name: "深き血脈",
      description: "仲間全員のHPが15%上がる。",
      weight: 0.4,
      locked: true,
      price: 500,
      effects: [ { type: "statMultiplier", stat: "hp", value: 1.15 } ]
    },

    twinEdge: {
      id: "twinEdge",
      name: "双つの刃",
      description: "仲間全員の攻撃が15%上がるかわりに、受けるダメージも10%増える。",
      weight: 0.35,
      locked: true,
      price: 560,
      effects: [
        { type: "statMultiplier", stat: "attack", value: 1.15 },
        { type: "damageTaken", value: 1.10 }
      ]
    },

    abyssBoon: {
      id: "abyssBoon",
      name: "深淵の恵み",
      description: "仲間全員の与えるダメージが12%増え、受けるダメージが12%減る。",
      weight: 0.25,
      locked: true,
      price: 900,
      effects: [
        { type: "damageDealt", value: 1.12 },
        { type: "damageTaken", value: 0.88 }
      ]
    },

    // --- 第一章クリア後に謎の商人が売る加護（腐食の毒沼をクリアすると並ぶ） ---
    //
    // α-9 のテストプレイで、クリア時にお金が余ったため足した（効果・値段・出やすさは作者が決めたもの）。
    // 出やすさは weight で決まる（data/run.js の rarityTiers：1.0 よく出る／0.7 ふつう／0.5 少ない／それ未満 まれ）。
    // 水・地・風は、火・光（最初から）と雷・闇（商人）にそろえた属性の加護。
    // 残りの4つは特性と同じ仕組みの効果を、仲間全員に掛ける版（data/abilities.js の説明を参照）

    waterVein: {
      id: "waterVein",
      name: "水脈の恵み",
      description: "水属性の技で与えるダメージが15%増える。",
      weight: 1.0,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 300,
      effects: [ { type: "damageDealt", value: 1.15, element: "water" } ]
    },

    earthEcho: {
      id: "earthEcho",
      name: "大地の響き",
      description: "地属性の技で与えるダメージが15%増える。",
      weight: 1.0,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 300,
      effects: [ { type: "damageDealt", value: 1.15, element: "earth" } ]
    },

    windWhisper: {
      id: "windWhisper",
      name: "風のささやき",
      description: "風属性の技で与えるダメージが15%増える。",
      weight: 1.0,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 300,
      effects: [ { type: "damageDealt", value: 1.15, element: "wind" } ]
    },

    drainFang: {
      id: "drainFang",
      name: "吸う牙",
      description: "通常攻撃で与えたダメージの15%だけ、HPが回復する。",
      weight: 0.25,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 1500,
      effects: [ { type: "drain", value: 0.15, normalAttackOnly: true } ]
    },

    lifeLamp: {
      id: "lifeLamp",
      name: "命の灯",
      description: "毎ターンの終わりに、HPが最大値の8%回復する。",
      weight: 0.7,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 1000,
      effects: [ { type: "regen", value: 0.08 } ]
    },

    ironWall: {
      id: "ironWall",
      name: "鉄壁の構え",
      description: "HPが半分以上のあいだ、受けるダメージが15%減る。",
      weight: 0.5,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 1350,
      effects: [ { type: "damageTaken", value: 0.85, condition: { hpAbove: 0.5 } } ]
    },

    swiftStart: {
      id: "swiftStart",
      name: "疾き初手",
      description: "戦闘の最初のターンだけ、仲間全員が先に動く。",
      weight: 0.5,
      locked: true,
      unlockedBy: "venomMarsh",
      price: 1000,
      effects: [ { type: "firstStrike" } ]
    },

    // --- 蔦這う回廊をクリアすると謎の商人が売る加護（作者の指定 2026-10-27）---
    //
    // 回廊で味わった「動きを奪われる」への備えと、萌芽の穴の特性（脱皮・放電・追い風）を仲間全員に掛ける版。
    // 効果・値段は作者が決めたもの。出やすさ（weight）は私の案で作者が確定（2026-10-28。高いものほど出にくくしてある）
    // ★ 効果が同じ種類の特性を持つ仲間がいるとき：
    //   逆巻く雷は放電（20%）と別々に判定する（BattleSystem._applyCounterStatus が見つかった効果を全部回す）。
    //   解き放ち・抜け風は特性と重ならず、どちらか1つだけが働く（_findEffect が最初の1つを返す）

    ivyWard: {
      id: "ivyWard",
      name: "蔦払い",
      description: "仲間全員の麻痺・眠り・封印の耐性が4上がる。",
      weight: 0.7,
      locked: true,
      unlockedBy: "ivyCorridor",
      price: 750,
      effects: [
        { type: "resistBonus", status: "paralysis", value: 4 },
        { type: "resistBonus", status: "sleep", value: 4 },
        { type: "resistBonus", status: "seal", value: 4 }
      ]
    },

    breakFree: {
      id: "breakFree",
      name: "解き放ち",
      description: "ターンの終わりに状態異常に掛かっていると、35%で自分で治す。",
      weight: 0.5,
      locked: true,
      unlockedBy: "ivyCorridor",
      price: 1000,
      effects: [ { type: "shedStatus", chance: 0.35 } ]
    },

    backlashThunder: {
      id: "backlashThunder",
      name: "逆巻く雷",
      description: "攻撃を受けると、20%で相手を麻痺させる。",
      weight: 0.5,
      locked: true,
      unlockedBy: "ivyCorridor",
      price: 1200,
      effects: [ { type: "counterStatus", status: "paralysis", chance: 0.2, trigger: "hit" } ]
    },

    // 特性「追い風」は2倍。加護は作者の指定で 1.88倍（2倍より少し弱く）
    slipWind: {
      id: "slipWind",
      name: "抜け風",
      description: "戦闘の最初の2ターン、仲間全員の素早さが1.88倍になる。",
      weight: 0.35,
      locked: true,
      unlockedBy: "ivyCorridor",
      price: 1500,
      effects: [ { type: "tailwind", value: 1.88, turns: 2 } ]
    },

    // --- クロニクル杯の予選を勝ち抜くと謎の商人が売る加護（v1.8.0。作者の指定 2026-11-26「加護を10個追加したい、予選突破後に買えるようになる」）---
    //
    // 名前・効果・値段・出やすさは私の案を作者がそのまま確定（2026-11-26「このままでいいよ」。確認表は game/加護の追加_確認.md）。
    // 1〜5 は 1.8.0 で増えた技の種類ごとの与ダメージ（skillKind。特性「剣豪」と同じ仕組み）。
    // 癒し手の祈りは回復の技の量（healDealt。全快・道具・再生・吸血には効かない）。
    // 陽炎の外套は陽炎の舞（回避率 +15%）と重なる（足し算）

    resonanceTune: {
      id: "resonanceTune",
      name: "共鳴の調べ",
      description: "共鳴の技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2000,
      effects: [ { type: "damageDealt", value: 1.15, skillKind: "resonance" } ]
    },

    dragonSigh: {
      id: "dragonSigh",
      name: "竜の吐息",
      description: "ブレスの技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2000,
      effects: [ { type: "damageDealt", value: 1.15, skillKind: "breath" } ]
    },

    bladeEdge: {
      id: "bladeEdge",
      name: "剣の冴え",
      description: "斬撃の技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2000,
      effects: [ { type: "damageDealt", value: 1.15, skillKind: "slash" } ]
    },

    fistMastery: {
      id: "fistMastery",
      name: "拳の極意",
      description: "体技の技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2000,
      effects: [ { type: "damageDealt", value: 1.15, skillKind: "body" } ]
    },

    danceSense: {
      id: "danceSense",
      name: "舞の心得",
      description: "踊りの技で与えるダメージが15%増える。",
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2000,
      effects: [ { type: "damageDealt", value: 1.15, skillKind: "dance" } ]
    },

    healerPrayer: {
      id: "healerPrayer",
      name: "癒し手の祈り",
      description: "回復の技で回復する量が20%増える。",
      weight: 0.7,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 1800,
      effects: [ { type: "healDealt", value: 1.2 } ]
    },

    welling: {
      id: "welling",
      name: "湧き出る泉",
      // 1.9.0（作者 2026-12-10「湧き出る泉 1→3％（割合に変更）」「3％と最低保証の＋3を追加」）。端数は切り捨て、3 より少なければ 3
      description: "毎ターンの終わりに、最大PPの3%が戻る（最低3）。",
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2500,
      effects: [ { type: "ppRegen", ratio: 0.03, min: 3 } ]
    },

    hazeMantle: {
      id: "hazeMantle",
      name: "陽炎の外套",
      description: "回避率が12%上がる。",   // 1.9.0 で 5% → 12%（作者 12-10）
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2500,
      effects: [ { type: "evasionBonus", value: 0.12 } ]
    },

    allWard: {
      id: "allWard",
      name: "万象の守り",
      description: "すべての状態異常への耐性が4上がる。",   // 1.9.0 で +2 → +4（作者 12-10）
      weight: 0.5,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 2200,
      effects: [ { type: "resistBonus", status: "all", value: 4 } ]
    },

    kingsBearing: {
      id: "kingsBearing",
      name: "王者の風格",
      description: "攻撃・防御・素早さが10%ずつ上がる。",   // 1.9.0 で 5% → 10%（作者 12-10）
      weight: 0.35,
      locked: true,
      afterEvent: "chronicleQualifier",
      price: 3500,
      effects: [
        { type: "statMultiplier", stat: "attack", value: 1.1 },
        { type: "statMultiplier", stat: "defense", value: 1.1 },
        { type: "statMultiplier", stat: "speed", value: 1.1 }
      ]
    }
  };
})(window.MyGame);
