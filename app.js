(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const cards = window.KARUTA_CARDS;
  const icons = {
    sound: '<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>',
    cards: '<rect x="8" y="4" width="12" height="15" rx="2"/><path d="m5 6-2 13a2 2 0 0 0 2 2l10 1M12 9h4m-4 4h3"/>',
    card: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h4"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .8c0 1.7-2.5 2-2.5 4m0 3h.01"/>',
    eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="m3 3 18 18M4.6 8.2C3 10 2 12 2 12s3.5 6.5 10 6.5c2 0 3.7-.6 5.1-1.5M9 5.9c1-.3 1.9-.4 3-.4 6.5 0 10 6.5 10 6.5s-.8 1.4-2.3 2.9"/>',
    play: '<path d="M7 4.4a.6.6 0 0 1 .9-.5l12 7.6a.6.6 0 0 1 0 1l-12 7.6a.6.6 0 0 1-.9-.5Z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7.5 5v14M16.5 5v14" stroke-width="4"/>',
    replay: '<path d="M4 11a8 8 0 1 1 .7 5M4 5v6h6"/>',
    next: '<path d="m4 5 11 7-11 7z" fill="currentColor" stroke="none"/><path d="M18 5v14" stroke-width="2.6"/>',
    history: '<path d="M3 10a9 9 0 1 1 1.6 8M3 5v5h5m4-4v6l4 2"/>',
    reset: '<path d="M4 10a8 8 0 1 1 .5 5M4 4v6h6"/>',
    sliders: '<path d="M3 6h6m5 0h7M3 12h11m5 0h2M3 18h3m5 0h10"/><circle cx="11.5" cy="6" r="2"/><circle cx="16.5" cy="12" r="2"/><circle cx="8.5" cy="18" r="2"/>',
    shuffle: '<path d="M3 6h2c4.5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c1.8 0 3.5-2 5-4.5M14 8c1.6-1.5 2.5-2 4-2h3m-3-3 3 3-3 3"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.2M4 12h.2M4 18h.2"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    book: '<path d="M12 6c-3.6-2-6-2-10-1v14c4-1.2 7-1 10 1 3-2 6-2.2 10-1V5c-4-1-6.4-1-10 1Zm0 0v14"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',
    done: '<path d="m4 12 5 5L20 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>'
  };
  function drawIcon(el, name) {
    el.dataset.icon = name;
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
  }
  function icon(name) {
    const el = document.createElement("i");
    drawIcon(el, name);
    return el;
  }
  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }
  document.querySelectorAll("i[data-icon]").forEach(el => drawIcon(el, el.dataset.icon));
  $("help").setAttribute("aria-label", "使い方");
  document.querySelectorAll("[data-count]").forEach(el => { el.textContent = cards.length; });
  $("progress").max = cards.length;

  const storeKey = "sainokuni-karuta.settings.v1";
  const defaults = {order: "random", speed: 1, repeat: 2, gap: 5, repeatGap: 2, phraseGap: "normal", auto: true, hidden: false};
  function readSettings() {
    const values = {...defaults};
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey));
      if (!saved) return values;
      if (["random","kana"].includes(saved.order)) values.order = saved.order;
      if (["short","normal","long"].includes(saved.phraseGap)) values.phraseGap = saved.phraseGap;
      if ([true,false].includes(saved.hidden)) values.hidden = saved.hidden;
      if ([true,false].includes(saved.auto)) values.auto = saved.auto;
      for (const [key,min,max,scale] of [["speed",.6,1.6,10],["gap",0,20,1],["repeat",1,5,1],["repeatGap",0,10,1]]) {
        if (Number.isFinite(saved[key])) values[key] = Math.round(Math.max(min, Math.min(saved[key], max)) * scale) / scale;
      }
    } catch { /* Storage can be disabled for local files or private browsing. */ }
    return values;
  }
  const settings = readSettings();
  let historyKey = "";
  let latest = null;
  const player = new window.KarutaPlayer(cards, renderPlayer);
  const previewAudio = new Audio();
  let previewVersion = 0;
  function saveSettings() {
    try { localStorage.setItem(storeKey, JSON.stringify(settings)); } catch { /* Still usable for this visit. */ }
  }
  function updateSettings() {
    document.querySelector('input[name="order"][value="' + settings.order + '"]').checked = true;
    for (const key of ["speed","repeat","gap","repeatGap"]) $(key).value = settings[key];
    $("phraseGap").value = settings.phraseGap;
    $("auto").checked = settings.auto;
    $("repeatGap").disabled = settings.repeat === 1;
    $("gap").disabled = !settings.auto;
    for (const key of ["speed","gap"]) {
      const field = $(key);
      field.style.setProperty("--fill", ((field.value - field.min) / (field.max - field.min) * 100) + "%");
    }
    $("speedValue").textContent = settings.speed.toFixed(1) + " 倍";
    $("gapValue").textContent = settings.gap + " 秒";
    $("speed").setAttribute("aria-valuetext", $("speedValue").textContent);
    $("gap").setAttribute("aria-valuetext", $("gapValue").textContent);
    player.configure(settings);
  }
  for (let s = 0; s <= 10; s++) $("repeatGap").add(new Option(s + " 秒", s));
  function changeSetting(key, value) { settings[key] = value; updateSettings(); saveSettings(); }
  for (const key of ["speed","repeat","gap","repeatGap"]) {
    $(key).addEventListener("input", e => changeSetting(key, Number(e.target.value)));
  }
  document.querySelectorAll('[name="order"]').forEach(el => el.addEventListener("change", () => changeSetting("order", el.value)));
  $("auto").addEventListener("change", e => changeSetting("auto", e.target.checked));
  $("phraseGap").addEventListener("change", e => changeSetting("phraseGap", e.target.value));

  function renderPlayer(state) {
    latest = state;
    const {status, current, history, repetition} = state;
    const shown = current || cards[0];
    if ($("paper").dataset.id !== shown.id) {
      $("paper").dataset.id = shown.id;
      $("cardKana").textContent = shown.kana;
      $("verse").replaceChildren(...shown.lines.map(line => node("span", "", line)));
      const longest = Math.max(...shown.lines.map(line => [...line].length));
      $("verse").style.setProperty("--longest", longest);
    }
    $("paper").classList.toggle("concealed", settings.hidden);
    $("paper").setAttribute("aria-label", settings.hidden ? "読み札は非表示です" : (current ? "読み札" : "見本札"));
    const visLabel = settings.hidden ? "読み札を表示" : "読み札を隠す";
    $("visibility").title = visLabel;
    $("visibility").setAttribute("aria-label", visLabel);
    $("visibility").setAttribute("aria-pressed", String(settings.hidden));
    drawIcon($("visibility").firstElementChild, settings.hidden ? "eyeOff" : "eye");
    const tags = {idle:["card","見本札"], playing:["sound","読み上げ中"], waiting:["clock","待ち時間"], paused:["pause","一時停止中"], ready:["card","次の札待ち"], finished:["done","練習終了"], error:["help","再生エラー"]};
    let [symbol, label] = tags[status];
    if (status === "playing") label += "　" + repetition + " 回目";
    if (status === "waiting") label += "　" + state.remainingSeconds + " 秒";
    $("sceneTag").replaceChildren(icon(symbol), label);
    $("used").textContent = history.length;
    $("remaining").textContent = cards.length - history.length;
    $("progress").value = history.length;
    $("replay").disabled = !current;
    $("next").disabled = !current || history.length >= cards.length;
    $("reset").disabled = !current;
    const labels = {idle:"読み上げ開始",playing:"一時停止",waiting:"一時停止",paused:"再開する",ready:"次の札を読む",finished:"もう一周する",error:"再生を試す"};
    $("play").replaceChildren(icon(["playing","waiting"].includes(status) ? "pause" : "play"), node("span", "", labels[status]));
    const message = status === "error" ? state.error : status === "finished" ? "全" + cards.length + "枚の練習が終わりました。" : "";
    $("message").hidden = !message;
    if ($("message").textContent !== message) $("message").textContent = message;
    const nextKey = history.map(c => c.id).join("-") + "/" + settings.hidden;
    if (nextKey !== historyKey) {
      historyKey = nextKey;
      $("historyCount").textContent = history.length + " 枚";
      if (!current || settings.hidden) {
        $("historyContent").replaceChildren(node("p", "history-empty", current ? "読み札を表示すると履歴を確認できます。" : "読み上げた札がここに並びます。"));
      } else {
        const list = node("div", "history-list");
        history.forEach((c, i) => {
          const b = node("button", "history-chip");
          b.append(node("small", "", history.length-i), c.kana);
          b.setAttribute("aria-label", (history.length-i) + "枚目「" + c.kana + "」の札を確認");
          b.addEventListener("click", () => openCard(c));
          list.append(b);
        });
        $("historyContent").replaceChildren(list);
      }
    }
  }
  $("play").addEventListener("click", () => player.toggle());
  $("next").addEventListener("click", () => player.next());
  $("replay").addEventListener("click", () => player.replay());
  $("visibility").addEventListener("click", () => {
    settings.hidden = !settings.hidden;
    renderPlayer(player.snapshot());
    saveSettings();
  });
  function pauseSession() { if (latest && ["playing","waiting"].includes(latest.status)) player.toggle(); }
  function stopPreview() {
    ++previewVersion;
    previewAudio.onended = null;
    previewAudio.onerror = null;
    previewAudio.pause();
  }
  const dialog = $("dialog");
  function openDialog(title, contents) {
    pauseSession();
    stopPreview();
    $("dialogTitle").textContent = title;
    $("dialogBody").replaceChildren(...contents);
    dialog.setAttribute("aria-labelledby", "dialogTitle");
    if (!dialog.open) dialog.showModal();
  }
  $("closeDialog").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", stopPreview);
  dialog.addEventListener("click", e => {
    if (e.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) dialog.close();
  });
  function openCard(card) {
    const verse = node("p", "detail-verse");
    verse.append(...card.lines.map(line => node("span", "", line)));
    const b = node("button", "primary");
    const feedback = node("p", "status-message");
    feedback.setAttribute("role", "status");
    function previewLabel(active) {
      b.replaceChildren(icon(active ? "pause" : "play"), active ? "停止する" : "この札を聴く");
    }
    previewLabel(false);
    b.addEventListener("click", () => {
      if (!previewAudio.paused) { stopPreview(); previewLabel(false); return; }
      const version = ++previewVersion;
      feedback.textContent = "";
      const failed = () => {
        if (version !== previewVersion) return;
        previewLabel(false);
        feedback.textContent = "音声を再生できませんでした。もう一度お試しください。";
      };
      previewAudio.src = window.KarutaPlayer.audioPath(card, settings.phraseGap);
      previewAudio.playbackRate = settings.speed;
      previewAudio.preservesPitch = true;
      previewAudio.onended = () => { if (version === previewVersion) previewLabel(false); };
      previewAudio.onerror = failed;
      previewLabel(true);
      previewAudio.play().catch(failed);
    });
    openDialog("「" + card.kana + "」の札", [verse, node("p","detail-reading",card.readings.join("　")), b, feedback]);
  }
  function normalized(s) {
    return s.normalize("NFKC").toLowerCase().replace(/[\s　]/g, "").replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 96));
  }
  function renderLibrary() {
    const query = normalized($("search").value);
    const matches = cards.filter(card => normalized([card.kana,...card.lines,...card.readings].join("")).includes(query));
    $("matches").textContent = matches.length + " 枚";
    const buttons = matches.map(card => {
      const b = node("button", "library-card");
      const lines = node("span","lines");
      lines.append(...card.lines.map(l => node("span","",l)));
      b.append(node("span","key",card.kana),lines,icon("sound"));
      b.addEventListener("click", () => openCard(card));
      return b;
    });
    $("libraryGrid").replaceChildren(...(buttons.length ? buttons : [node("p", "history-empty", "該当する札がありません。")]));
  }
  function showRoute() {
    const inLibrary = location.hash === "#library";
    if (inLibrary) { pauseSession(); renderLibrary(); }
    if (dialog.open) dialog.close();
    $("readerView").hidden = inLibrary;
    $("libraryView").hidden = !inLibrary;
    $("readerLink").removeAttribute("aria-current"); $("libraryLink").removeAttribute("aria-current");
    $(inLibrary ? "libraryLink" : "readerLink").setAttribute("aria-current", "page");
  }
  $("search").addEventListener("input", renderLibrary);
  window.addEventListener("hashchange", showRoute);
  window.addEventListener("pagehide", () => { pauseSession(); stopPreview(); });
  $("reset").addEventListener("click", () => {
    const cancel = node("button", "secondary", "戻る");
    const reset = node("button", "primary", "リセットする");
    const actions = node("div", "dialog-actions");
    actions.append(cancel, reset);
    cancel.onclick = () => dialog.close();
    reset.onclick = () => { player.reset(); dialog.close(); };
    openDialog("はじめから練習しますか？", [node("p", "", "今回の履歴を消し、全46枚を用意します。読み上げ設定は引き継ぎます。"), actions]);
  });
  $("help").addEventListener("click", () => {
    const list = node("ol");
    for (const line of ["取り札を広げ、読み上げ順・速度・回数を選びます。","「読み上げ開始」で練習を始めます。ランダム順では、一周するまで同じ札は重複しません。","「もう一度」で今の札を最初から読みます。「自動で次の札へ」を切ると、自分のペースで札を送れます。","札の右上にある目のボタンで、読み札と履歴を隠せます。","「札一覧」では、五十音・本文・ふりがなで検索し、好きな札を聴けます。"]) list.append(node("li","",line));
    openDialog("使い方", [list]);
  });
  $("credits").addEventListener("click", () => {
    const links = node("ul");
    for (const [name, href] of [
      ["群馬大学 郷土かるたコレクション（原札）","https://carta.media.gunma-u.ac.jp/kanto/data_103sainokuni/index.html"],
      ["埼玉県立図書館（札一覧）","https://www.lib.pref.saitama.jp/collection/21.html"],
      ["埼玉県立図書館（二次利用の問い合わせ先）","https://www.lib.pref.saitama.jp/collection/saitama/karuta/index.html"],
      ["埼玉県教育委員会（競技必携）","https://www.pref.saitama.lg.jp/f2215/station/sainokuni21karuta/21karuta-manual.html"],
      ["VOICEVOX:四国めたん","https://voicevox.hiroshiba.jp/product/shikoku_metan/"],
      ["Karuta Chant（練習操作の参考）","https://karutaclub.com/karutachant/"]
    ]) {
      const link = node("a","",name);
      link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer";
      const li = node("li"); li.append(link); links.append(li);
    }
    openDialog("資料・クレジット", [node("p","","『彩の国21世紀郷土かるた』の著作者は埼玉県教育委員会です。この練習アプリでは、群馬大学所蔵の第2版第2刷に基づいて読み札を文字起こししました。"),node("p","","読み手はVOICEVOX:四国めたん（ノーマル）です。画面の風景は埼玉を題材にしたオリジナルの生成イラストです。"),links]);
  });
  updateSettings();
  showRoute();
})();
