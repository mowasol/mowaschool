/* メニュー、無料体験フォーム、ブロック、音、診断。
   文言のほとんどは index.html にあります。ここは動きだけです。 */

(function () {
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector("#site-nav");

  function setOpen(open) {
    if (!toggle || !nav) return;
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
  }

  if (nav) {
    nav.addEventListener("click", function (event) {
      var target = event.target;
      if (target && target.closest && target.closest("a")) setOpen(false);
    });
  }

  var sticky = document.querySelector(".sticky-cta");
  var trial = document.querySelector("#trial");
  if (sticky && trial && "IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        sticky.classList.toggle("is-hidden", entries[0].isIntersecting);
      },
      { threshold: 0.2 }
    );
    observer.observe(trial);
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && toggle && toggle.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      toggle.focus();
    }
  });

  var messages = {
    保護者名: "保護者名を入力してください",
    学年: "学年を選択してください",
    連絡先: "電話番号またはメールアドレスを入力してください",
  };

  var form = document.querySelector("#trial-form");
  var thanks = document.querySelector("#trial-thanks");
  var errorBox = document.querySelector("#trial-error");

  function applyMessages() {
    if (!form) return;
    form.querySelectorAll("[required]").forEach(function (field) {
      if (field.validity.valueMissing) {
        field.setCustomValidity(messages[field.name] || "入力してください");
        field.setAttribute("aria-invalid", "true");
      } else {
        field.setCustomValidity("");
        field.removeAttribute("aria-invalid");
      }
    });
  }

  if (form) {
    form.querySelectorAll("[required]").forEach(function (field) {
      field.addEventListener("input", function () {
        field.setCustomValidity("");
        field.removeAttribute("aria-invalid");
      });
    });
  }

  function showThanks(sent) {
    if (!form || !thanks) return;
    var title = thanks.querySelector("[data-thanks-title]");
    var body = thanks.querySelector("[data-thanks-body]");
    if (title) title.textContent = sent ? "送信しました" : "入力の確認ができました";
    if (body) {
      body.textContent = sent
        ? "無料体験のお申し込みを受け付けました。担当の玉木より、お電話またはメールで日程をご連絡します。"
        : "送信先が未設定のため、この内容は教室に届いていません。お電話（096-282-8122、担当：玉木）でご連絡ください。";
    }
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus();
  }

  function showError(message) {
    if (!errorBox || !form) return;
    errorBox.hidden = false;
    errorBox.textContent = message;
    var submit = form.querySelector("[type=submit]");
    if (submit) {
      submit.disabled = false;
      submit.textContent = "無料体験を申し込む";
    }
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!errorBox) return;
      errorBox.hidden = true;
      applyMessages();
      if (!form.reportValidity()) return;

      var honey = form.querySelector("[name=_honey]");
      if (honey && honey.value) {
        showThanks(true);
        return;
      }

      var endpoint = (form.getAttribute("data-endpoint") || "").trim();
      var submit = form.querySelector("[type=submit]");
      if (submit) {
        submit.disabled = true;
        submit.textContent = "送信しています…";
      }

      if (!endpoint) {
        showThanks(false);
        return;
      }

      var body = new FormData();
      body.set("_subject", "【モワソリューションズスクール】無料体験の申し込み");
      body.set("_template", "table");
      body.set("_captcha", "false");
      new FormData(form).forEach(function (value, key) {
        if (typeof value !== "string" || key === "_honey" || key.charAt(0) === "_") return;
        body.set(key, value);
      });
      var contact = body.get("連絡先");
      if (typeof contact === "string" && contact.indexOf("@") !== -1) {
        body.set("email", contact);
        body.set("_replyto", contact);
      }

      fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: body,
      })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (payload) {
            return { response: response, payload: payload || {} };
          });
        })
        .then(function (result) {
          var payload = result.payload;
          var successFlag = payload.success;
          var ok = result.response.ok && successFlag !== false && successFlag !== "false";
          if (!ok) {
            var activation = /activat|confirm/i.test(payload.message || "");
            showError(
              activation
                ? "教室側のメール受信確認がまだ完了していません。お手数ですが、お電話（096-282-8122）でお申し込みください。"
                : "送信できませんでした。時間をおいて再度お試しください。お急ぎの場合はお電話（096-282-8122、担当：玉木）ください。"
            );
            return;
          }
          showThanks(true);
        })
        .catch(function () {
          showError("送信できませんでした。通信状況をご確認のうえ、再度お試しください。お急ぎの場合はお電話（096-282-8122）ください。");
        });
    });
  }

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function wait(ms) {
    if (reduced) return Promise.resolve();
    return new Promise(function (resolve) { window.setTimeout(resolve, ms); });
  }

  function setupBlocks() {
    var actor = document.querySelector("#actor");
    var body = document.querySelector("#actor-body");
    var speech = document.querySelector("#speech");
    var queueEl = document.querySelector("#block-queue");
    var live = document.querySelector("#play-live");
    var runBtn = document.querySelector("#block-run");
    if (!actor || !body || !queueEl || !runBtn) return;

    var labels = { right: "みぎへ", left: "ひだりへ", jump: "ジャンプ", spin: "くるっと", say: "できた！" };
    var queue = [];
    var busy = false;

    function render() {
      queueEl.innerHTML = "";
      if (queue.length === 0) {
        var empty = document.createElement("li");
        empty.className = "queue-empty";
        empty.textContent = "ブロックはまだないよ";
        queueEl.appendChild(empty);
        return;
      }
      queue.forEach(function (id, index) {
        var li = document.createElement("li");
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip chip-" + id;
        btn.textContent = labels[id] || id;
        btn.setAttribute("aria-label", (index + 1) + "番目の" + labels[id] + "をはずす");
        btn.addEventListener("click", function () {
          if (busy) return;
          queue.splice(index, 1);
          render();
        });
        li.appendChild(btn);
        queueEl.appendChild(li);
      });
    }

    document.querySelectorAll("[data-block]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (busy) return;
        var id = button.getAttribute("data-block");
        if (!id) return;
        if (queue.length >= 6) {
          queueEl.classList.add("is-full");
          window.setTimeout(function () { queueEl.classList.remove("is-full"); }, 280);
          return;
        }
        queue.push(id);
        render();
      });
    });

    var clearBtn = document.querySelector("#block-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (busy) return;
        queue.length = 0;
        actor.style.left = "8%";
        if (speech) speech.hidden = true;
        render();
      });
    }

    runBtn.addEventListener("click", function () {
      if (busy || queue.length === 0) return;
      busy = true;
      runBtn.disabled = true;
      var pos = 8;
      var chain = Promise.resolve();
      queue.forEach(function (id) {
        chain = chain.then(function () {
          if (id === "right") pos = Math.min(72, pos + 16);
          if (id === "left") pos = Math.max(4, pos - 16);
          actor.style.left = pos + "%";
          if (id === "jump") {
            body.classList.remove("is-jump");
            void body.offsetWidth;
            body.classList.add("is-jump");
          }
          if (id === "spin") {
            body.classList.remove("is-spin");
            void body.offsetWidth;
            body.classList.add("is-spin");
          }
          if (speech) speech.hidden = id !== "say";
          if (live) live.textContent = labels[id] || "";
          return wait(reduced ? 0 : 520).then(function () {
            body.classList.remove("is-jump", "is-spin");
          });
        });
      });
      chain.then(function () {
        busy = false;
        runBtn.disabled = false;
      });
    });

    render();
  }

  function setupSound() {
    var pads = document.querySelectorAll("[data-note]");
    var status = document.querySelector("#sound-status");
    var song = [];
    var recording = false;
    var ctx = null;

    function audio() {
      if (!ctx) ctx = new AudioContext();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }

    function play(freq, when) {
      var context;
      try {
        context = audio();
      } catch (err) {
        if (status) status.textContent = "このブラウザでは音が出ません";
        return;
      }
      var start = context.currentTime + (when || 0);
      var osc = context.createOscillator();
      var gain = context.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    }

    pads.forEach(function (pad) {
      pad.addEventListener("click", function () {
        var freq = Number(pad.getAttribute("data-note"));
        if (!freq) return;
        play(freq, 0);
        pad.classList.add("is-on");
        window.setTimeout(function () { pad.classList.remove("is-on"); }, 140);
        if (recording && song.length < 8) {
          song.push(freq);
          if (status) status.textContent = "きろく中 " + song.length + "こ";
        }
      });
    });

    var rec = document.querySelector("#sound-rec");
    if (rec) {
      rec.addEventListener("click", function () {
        recording = !recording;
        rec.setAttribute("aria-pressed", recording ? "true" : "false");
        rec.textContent = recording ? "きろく中" : "きろく";
        if (recording) {
          song.length = 0;
          if (status) status.textContent = "きろく中。パッドをタップして";
        } else if (status) {
          status.textContent = song.length ? song.length + "こ とれた" : "まだ音がないよ";
        }
      });
    }

    var replay = document.querySelector("#sound-play");
    if (replay) {
      replay.addEventListener("click", function () {
        if (song.length === 0) {
          if (status) status.textContent = "さきに きろく してね";
          return;
        }
        song.forEach(function (freq, index) { play(freq, index * 0.32); });
        if (status) status.textContent = "さいせい中";
      });
    }

    var clearSound = document.querySelector("#sound-clear");
    if (clearSound) {
      clearSound.addEventListener("click", function () {
        song.length = 0;
        recording = false;
        if (rec) {
          rec.setAttribute("aria-pressed", "false");
          rec.textContent = "きろく";
        }
        if (status) status.textContent = "けしたよ";
      });
    }
  }

  function setupQuiz() {
    var root = document.querySelector("#quiz-app");
    if (!root) return;
    var bands = {};
    document.querySelectorAll("article.course[data-band]").forEach(function (el) {
      var id = el.getAttribute("data-band");
      var heading = el.querySelector("h3");
      var items = [];
      el.querySelectorAll("li").forEach(function (li) {
        items.push(li.textContent.replace(/\s+/g, " ").trim());
      });
      bands[id] = { title: heading ? heading.textContent.replace(/\s+/g, " ").trim() : "", items: items };
    });

    var steps = [
      {
        q: "いちばん、やってみたいのは？",
        key: "interest",
        options: [
          { id: "game", label: "ゲームをつくる" },
          { id: "robot", label: "ロボットを動かす" },
          { id: "movie", label: "動画や絵" },
          { id: "unsure", label: "まだわからない" },
        ],
      },
      {
        q: "学年はどれに近い？",
        key: "grade",
        options: [
          { id: "lower", label: "小学校の低学年くらい" },
          { id: "upper", label: "小学校の高学年くらい" },
          { id: "junior", label: "中学生" },
          { id: "unknown", label: "相談して決めたい" },
        ],
      },
      {
        q: "パソコンはどれ？",
        key: "pc",
        options: [
          { id: "new", label: "ほとんど初めて" },
          { id: "school", label: "学校で触ったことがある" },
          { id: "often", label: "自分でも触っている" },
        ],
      },
    ];

    var answers = {};
    var index = 0;

    function interestLine(interest) {
      if (interest === "game") return "ゲームは、Scratch や Hour of Code から作れます。";
      if (interest === "robot") return "ロボット工作は、低学年のレッスンに入っています。";
      if (interest === "movie") return "動画編集は、高学年のレッスンに入っています。";
      return "当日、気になるものから触ってもらえます。中身はその子に合わせて選べます。";
    }

    function showStep() {
      var step = steps[index];
      root.innerHTML = "";
      var progress = document.createElement("p");
      progress.className = "quiz-progress";
      progress.textContent = (index + 1) + " / " + steps.length;
      var title = document.createElement("p");
      title.className = "quiz-q";
      title.textContent = step.q;
      var list = document.createElement("div");
      list.className = "quiz-options";
      step.options.forEach(function (option) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "quiz-option";
        button.textContent = option.label;
        button.addEventListener("click", function () {
          answers[step.key] = option.id;
          index += 1;
          if (index >= steps.length) showResult();
          else showStep();
        });
        list.appendChild(button);
      });
      root.appendChild(progress);
      root.appendChild(title);
      root.appendChild(list);
    }

    function showResult() {
      var band = bands[answers.grade] || null;
      var pc = answers.pc === "new"
        ? "初めてでも、低学年はブロックを並べるところから始められます。"
        : "経験があっても、その子のやりたいところから進めます。";
      root.innerHTML = "";
      var title = document.createElement("h3");
      title.textContent = band ? band.title + "が近そうです" : "体験で、一緒に決めよう";
      var lead = document.createElement("p");
      lead.textContent = interestLine(answers.interest) + " " + pc;
      var list = document.createElement("ul");
      list.className = "check-list";
      if (band) {
        band.items.forEach(function (item) {
          var li = document.createElement("li");
          li.textContent = item;
          list.appendChild(li);
        });
      } else {
        ["小学校低学年", "小学校高学年", "中学生〜"].forEach(function (item) {
          var li = document.createElement("li");
          li.textContent = item + "のメニューがあります。何年生から含むかは、申し込みのときに確認できます。";
          list.appendChild(li);
        });
      }
      var note = document.createElement("p");
      note.className = "source-note";
      note.textContent = "レッスンの中身は、学年の目安に沿ってその子に合わせます。曜日と時間は、申し込み後にご案内します。";
      var actions = document.createElement("div");
      actions.className = "hero-actions";
      var cta = document.createElement("a");
      cta.className = "btn btn-primary";
      cta.href = "#trial";
      cta.textContent = "無料体験を申し込む";
      var again = document.createElement("button");
      again.type = "button";
      again.className = "btn btn-secondary";
      again.textContent = "もう一度";
      again.addEventListener("click", function () {
        index = 0;
        showStep();
      });
      actions.appendChild(cta);
      actions.appendChild(again);
      root.appendChild(title);
      root.appendChild(lead);
      root.appendChild(list);
      root.appendChild(note);
      root.appendChild(actions);
    }

    showStep();
  }

  setupBlocks();
  setupSound();
  setupQuiz();
})();
