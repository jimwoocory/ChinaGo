/* 小小棋友会 · 教师弹窗（目录、带课提示、跳过二次确认、手机底部工具抽屉） */
(function () {
  function openModal(opts) {
    closeModal();
    const bd = document.createElement("div");
    bd.className = "modal-backdrop" + (opts.sheet ? " sheet-mode" : "");
    bd.id = "xxqyActiveModal";

    const panel = document.createElement("div");
    panel.className = "modal-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");

    const head = document.createElement("div");
    head.className = "modal-head";
    const h3 = document.createElement("h3");
    h3.textContent = opts.title || "";
    const btnClose = document.createElement("button");
    btnClose.type = "button";
    btnClose.className = "icon-circle-btn";
    btnClose.setAttribute("aria-label", "关闭");
    btnClose.innerHTML = window.XXQY_SVG_ICON ? window.XXQY_SVG_ICON(window.XXQY_ICONS.close) : "×";
    btnClose.addEventListener("click", closeModal);
    head.append(h3, btnClose);

    panel.appendChild(head);
    if (opts.content) panel.appendChild(opts.content);
    bd.appendChild(panel);
    bd.addEventListener("click", (e) => { if (e.target === bd) closeModal(); });
    document.body.appendChild(bd);
    return bd;
  }

  function closeModal() {
    const old = document.getElementById("xxqyActiveModal");
    if (old) old.remove();
  }

  function openTeacherTip(step) {
    const wrap = document.createElement("div");
    const t = step.teacher || {};
    [
      ["环节时长", t.duration || step.minute || "按班级节奏灵活掌控"],
      ["提问话术", t.ask || "引导孩子先观察画面，再用自己的话说出来。"],
      ["观察重点", t.watch || "留意孩子是否理解规则并轮流参与。"]
    ].forEach(([lbl, txt]) => {
      const box = document.createElement("div");
      box.className = "teacher-block";
      box.innerHTML = `<div class="tb-lbl">${lbl}</div><p></p>`;
      box.querySelector("p").textContent = txt;
      wrap.appendChild(box);
    });
    openModal({ title: `带课提示 · ${step.title}`, content: wrap });
  }

  function openDirectory(steps, currentId, doneSet, onPick) {
    const grid = document.createElement("div");
    grid.className = "dir-list";
    steps.forEach((s, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dir-item" + (s.id === currentId ? " active" : "");
      const mark = doneSet.has(s.id) ? " ✓" : "";
      const title = document.createElement("span");
      title.style.fontWeight = "800";
      title.textContent = `${idx + 1}. ${s.title}${mark}`;
      const sub = document.createElement("small");
      sub.textContent = s.minute || "";
      btn.append(title, sub);
      btn.addEventListener("click", () => {
        closeModal();
        onPick(s.id);
      });
      grid.appendChild(btn);
    });
    openModal({ title: "课堂目录（点击直达任意环节）", content: grid });
  }

  function openConfirmSkip(nextTitle, onConfirm) {
    const wrap = document.createElement("div");
    const p = document.createElement("p");
    p.style.cssText = "margin:0 0 20px;color:var(--ink-2);font-weight:600;line-height:1.6;";
    p.textContent = nextTitle
      ? `当前活动还没完成。由老师带到下一步「${nextTitle}」？课后会提示补记没有做完的环节。`
      : "当前活动还没完成。由老师带到下一步？课后会提示补记没有做完的环节。";

    const row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;";
    const bCancel = document.createElement("button");
    bCancel.type = "button";
    bCancel.className = "btn-secondary";
    bCancel.textContent = "取消";
    bCancel.addEventListener("click", closeModal);

    const bGo = document.createElement("button");
    bGo.type = "button";
    bGo.className = "btn-primary";
    bGo.style.minHeight = "52px";
    bGo.style.fontSize = "17px";
    bGo.textContent = "继续到下一步";
    bGo.addEventListener("click", () => {
      closeModal();
      onConfirm();
    });
    row.append(bCancel, bGo);
    wrap.append(p, row);
    openModal({ title: "由老师带到下一步？", content: wrap });
  }

  function openMobileToolSheet(items) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;";
    items.forEach((it) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tool-btn" + (it.active ? " active" : "");
      b.style.cssText = "width:100%;justify-content:center;min-height:54px;border-radius:16px;";
      b.textContent = it.label;
      if (it.disabled) b.disabled = true;
      b.addEventListener("click", () => {
        closeModal();
        it.onClick();
      });
      wrap.appendChild(b);
    });
    openModal({ title: "课堂工具", content: wrap, sheet: true });
  }

  window.XXQY_UI_MODALS = {
    openModal,
    closeModal,
    openTeacherTip,
    openDirectory,
    openConfirmSkip,
    openMobileToolSheet
  };
})();
