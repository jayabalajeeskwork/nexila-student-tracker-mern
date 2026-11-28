function Overview({ d, vb, vs, vd, up, paid, att, nav, bn }) {
        const [sub, setSub] = useState(null),
          [rf, setRf] = useState("all"),
          [ca, setCa] = useState(""),
          [cb, setCb] = useState("");
        if (ROLE === "student")
          return h`<${StuHome} d=${d} vs=${vs} att=${att} bn=${bn}/>`;
        const ab = vs
          .filter((s) => !s.comp && streak(d, s.id) >= 3)
          .sort((x, y) => streak(d, y.id) - streak(d, x.id));
        if (sub && sub !== "list")
          return h`<${Prof} d=${d} up=${up} paid=${paid} att=${att} sid=${sub} back=${() => setSub("list")}/>`;
        if (sub === "list")
          return h`<div><${Back} go=${() => setSub(null)} l="Overview"/><h2 style=${{ marginTop: 4 }}>Long absentees (${ab.length})</h2><div class="mut" style=${{ marginBottom: 8 }}>Absent for the last 3 or more classes in a row.</div>${ab.length ? ab.map((s) => h`<div class="card" key=${s.id} style=${{ cursor: "pointer" }} onClick=${() => setSub(s.id)}><div class="row sp"><span class="b">${s.name}</span><span class="tag" style=${{ color: "var(--bad)" }}>${streak(d, s.id)} absent in a row</span></div><div class="mut">${(d.batches.find((b) => b.id === s.batch) || {}).name || "—"} · ${s.phone}</div></div>`) : h`<div class="empty">No long absentees right now.</div>`}</div>`;
        const t = today();
        let p = 0,
          a = 0;
        const r = rng(rf, ca, cb),
          inR = (x) => !r || (x >= r[0] && x <= r[1]);
        Object.entries(d.att).forEach(([k, rec]) => {
          const [dt, bid] = k.split("|");
          if (!inR(dt) || !vb.some((b) => b.id === bid)) return;
          vs.forEach((s) => {
            if (s.batch === bid) {
              if (rec[s.id] === true) p++;
              if (rec[s.id] === false) a++;
            }
          });
        });
        const fs = vs.filter((s) =>
            inR(
              s.joined ||
                (d.batches.find((b) => b.id === s.batch) || {}).start ||
                "",
            ),
          ),
          bs = vb.filter((b) => b.status === "active" && inR(b.start || "")),
          rev = fs.reduce((x, s) => x + s.fee, 0),
          col = d.pays
            .filter((x) => inR(x.date) && vs.some((s) => s.id === x.sid))
            .reduce((x, y) => x + y.amt, 0),
          pend = fs.reduce((x, s) => x + Math.max(0, s.fee - paid(s.id)), 0);
        const T3 = addD(today(), 3),
          rem = isA()
            ? d.students.filter(
                (s) => s.fee - paid(s.id) > 0 && s.nextDue && s.nextDue <= T3,
              )
            : [],
          od = rem.filter((s) => s.nextDue < today()).length,
          dtd = rem.filter((s) => s.nextDue === today()).length;
        return h`<div><div class="row sp"><h2>Overview</h2><select aria-label="Date filter" style=${{ width: "auto", margin: 0, minHeight: 40 }} value=${rf} onChange=${(e) => setRf(e.target.value)}>${[
          ["all", "All dates"],
          ["today", "Today"],
          ["week", "This week"],
          ["lweek", "Last week"],
          ["month", "This month"],
          ["lmonth", "Last month"],
          ["year", "This year"],
          ["lyear", "Last year"],
          ["custom", "Custom range"],
        ].map(
          ([k, l]) => h`<option key=${k} value=${k}>${l}</option>`,
        )}</select></div>${rf === "custom" && h`<div class="row" style=${{ flexWrap: "nowrap", marginTop: 8 }}><input type="date" aria-label="From" value=${ca} onChange=${(e) => setCa(e.target.value)}/><input type="date" aria-label="To" value=${cb} onChange=${(e) => setCb(e.target.value)}/></div>`}${isA() && rem.length > 0 && h`<div class="card" style=${{ cursor: "pointer", borderColor: "var(--warn)" }} onClick=${() => nav("fees")}><div class="row sp"><span class="b">Fee reminders</span><span class="tag" style=${{ color: "var(--warn)" }}>${rem.length}</span></div><div class="mut">${od} overdue · ${dtd} due today · ${rem.length - od - dtd} due in the next 3 days</div></div>`}<div class="grid">${[["Students", fs.length, "students"], ["Active batches", bs.length, "batches"], ["Active internship batches", bs.filter((b) => pg(b) === "INT").length, "batches", { prog: "INT" }], ...(isA() ? [["Tutors", d.tutors.length, "tutors"]] : []), ["Domains", vd.length, "domains"], ["Present", p, "attend"], ["Absent", a, "attend"]].map(([l, v, k, x]) => h`<div class="card" key=${l} style=${{ cursor: "pointer" }} onClick=${() => nav(k, x)}><div class="mut">${l}</div><div class="stat">${v}</div></div>`)}</div>${
          isA() &&
          h`<div class="grid" style=${{ gridTemplateColumns: "repeat(3,1fr)", marginTop: 10 }}>${[
            ["Total revenue", rev],
            ["Collected", col],
            ["Pending", pend, "fees"],
          ].map(
            ([l, v, k]) =>
              h`<div class="card" key=${l} style=${{ cursor: k ? "pointer" : "default" }} onClick=${() => k && nav(k)}><div class="mut">${l}</div><div class="b" style=${{ fontSize: 17 }}>${money(v)}</div></div>`,
          )}</div><div class="mut" style=${{ margin: "6px 0 0" }}>Revenue and pending are for students who joined in this period. Collected is money received in this period.</div>`
        }<div class="card" style=${{ cursor: "pointer", marginTop: 10 }} onClick=${() => setSub("list")}><div class="row sp"><span class="b">Long absentees</span><span class="tag" style=${{ color: ab.length ? "var(--bad)" : "var(--ok)" }}>${ab.length}</span></div><div class="mut">${
          ab.length
            ? ab
                .slice(0, 3)
                .map((s) => s.name)
                .join(", ") + (ab.length > 3 ? " and more" : "")
            : "No student has missed 3 classes in a row."
        }</div></div></div>`;
      }2