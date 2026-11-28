 function Dash({ d, paid }) {
        const [rf, setRf] = useState("month"),
          [ca, setCa] = useState(""),
          [cb, setCb] = useState(""),
          r = rng(rf, ca, cb),
          inR = (x) => !r || (x >= r[0] && x <= r[1]),
          td = today();
        const jn = (s) =>
            s.joined ||
            (d.batches.find((b) => b.id === s.batch) || {}).start ||
            "",
          bOf = (s) => d.batches.find((b) => b.id === s.batch) || {},
          dnm = (s) =>
            (d.domains.find((x) => x.id === bOf(s).domain) || {}).name ||
            "No domain";
        const M = (rg) => {
          const i = (x) => !rg || (x >= rg[0] && x <= rg[1]),
            S = d.students.filter((s) => i(jn(s)));
          let p = 0,
            t = 0;
          Object.entries(d.att).forEach(([k, rc]) => {
            if (i(k.split("|")[0]))
              Object.values(rc).forEach((v) => {
                t++;
                if (v) p++;
              });
          });
          return {
            col: d.pays.filter((x) => i(x.date)).reduce((a, x) => a + x.amt, 0),
            rev: S.reduce((a, s) => a + s.fee, 0),
            nw: S.length,
            ar: t ? Math.round((p / t) * 100) : null,
            cm: d.students.filter((s) => s.comp && i(s.comp.date)).length,
          };
        };
        const K = M(r),
          S = d.students.filter((s) => inR(jn(s))),
          paidS = S.reduce((a, s) => a + Math.min(s.fee, paid(s.id)), 0),
          pend = K.rev - paidS,
          rate = K.rev ? Math.round((paidS / K.rev) * 100) : 0;
        const act = d.students.filter((s) => !s.comp),
          done = d.students.length - act.length,
          placed = d.students.filter(
            (s) => s.comp && s.comp.place === "Placed",
          ).length;
        const cnt = (arr, f) => {
            const o = {};
            arr.forEach((x) => {
              const k = f(x);
              o[k] = (o[k] || 0) + 1;
            });
            return Object.entries(o).sort((a, b) => b[1] - a[1]);
          },
          sum = (arr, f, g) => {
            const o = {};
            arr.forEach((x) => {
              const k = f(x);
              o[k] = (o[k] || 0) + g(x);
            });
            return Object.entries(o).sort((a, b) => b[1] - a[1]);
          };
        const byProg = cnt(d.students, (s) => PN[spg(d, s)] || "Other"),
          byDom = cnt(act, dnm),
          revDom = sum(S, dnm, (s) => s.fee),
          revProg = sum(
            S,
            (s) => PN[spg(d, s)] || "Other",
            (s) => s.fee,
          ),
          mode = sum(
            d.pays.filter((x) => inR(x.date)),
            (x) => x.mode || "Not recorded",
            (x) => x.amt,
          );
        const bal = (s) => s.fee - paid(s.id),
          od = d.students.filter(
            (s) => bal(s) > 0 && s.nextDue && s.nextDue < td,
          ),
          odAmt = od.reduce((a, s) => a + bal(s), 0),
          noDue = d.students.filter((s) => bal(s) > 0 && !s.nextDue).length,
          wk = d.students
            .filter(
              (s) =>
                bal(s) > 0 &&
                s.nextDue &&
                s.nextDue >= td &&
                s.nextDue <= addD(td, 7),
            )
            .reduce((a, s) => a + bal(s), 0);
        const trend = [5, 4, 3, 2, 1, 0].map((i) => {
          const n = new Date(),
            a = new Date(n.getFullYear(), n.getMonth() - i, 1),
            b = new Date(n.getFullYear(), n.getMonth() - i + 1, 0),
            f = (x) =>
              new Date(x - x.getTimezoneOffset() * 6e4)
                .toISOString()
                .slice(0, 10),
            lo = f(a),
            hi = f(b);
          return [
            MON[a.getMonth()],
            d.pays
              .filter((x) => x.date >= lo && x.date <= hi)
              .reduce((s, x) => s + x.amt, 0),
          ];
        });
        const bRate = d.batches
          .filter((b) => b.status === "active")
          .map((b) => {
            let p = 0,
              t = 0;
            Object.entries(d.att).forEach(([k, rc]) => {
              const [dt, bi] = k.split("|");
              if (bi === b.id && inR(dt))
                Object.values(rc).forEach((v) => {
                  t++;
                  if (v) p++;
                });
            });
            return [b.name, t ? Math.round((p / t) * 100) : null];
          })
          .filter((x) => x[1] !== null)
          .sort((a, b) => a[1] - b[1]);
        const lng = act.filter((s) => streak(d, s.id) >= 3).length,
          lateB = d.batches.filter(
            (b) => b.status === "active" && dueOf(b) && dueOf(b) < td,
          ).length,
          ab = d.batches.filter((b) => b.status === "active").length,
          tl = d.tutors
            .map((t) => [
              t.name,
              act.filter((s) => bOf(s).tutor === t.id).length,
            ])
            .sort((a, b) => b[1] - a[1]);
        const cmp = [
            ["This month", M(rng("month")), "Last month", M(rng("lmonth"))],
            ["This year", M(rng("year")), "Last year", M(rng("lyear"))],
          ],
          c0 = cmp[0];
        const CM = [
            ["Fees collected", "col", money],
            ["Revenue booked", "rev", money],
            ["New students", "nw", (x) => x],
            ["Attendance rate", "ar", (x) => (x == null ? "-" : x + "%")],
            ["Courses completed", "cm", (x) => x],
          ],
          dl = (a, b) =>
            !b || a == null
              ? "-"
              : (a >= b ? "▲ " : "▼ ") +
                Math.abs(Math.round(((a - b) / b) * 100)) +
                "%";
        const tip = [];
        if (od.length)
          tip.push(
            od.length +
              " students have overdue fees worth " +
              money(odAmt) +
              ". Follow up first from the Fees pending list.",
          );
        if (noDue)
          tip.push(
            noDue +
              " students with pending fees have no next payment date, so nobody is following them up.",
          );
        if (K.rev && rate < 70)
          tip.push(
            "Only " +
              rate +
              "% of the fees billed in this period have been collected.",
          );
        if (bRate[0] && bRate[0][1] < 75)
          tip.push(
            "Batch " +
              bRate[0][0] +
              " has the lowest attendance (" +
              bRate[0][1] +
              "%). Check with its tutor.",
          );
        if (lng)
          tip.push(
            lng +
              " active students missed their last 3 or more classes in a row. Call them before they drop out.",
          );
        if (lateB)
          tip.push(
            lateB + " active batches are past their planned completion date.",
          );
        if (revDom[0] && K.rev)
          tip.push(
            revDom[0][0] +
              " brings the most revenue (" +
              Math.round((revDom[0][1] / K.rev) * 100) +
              "% of revenue in this period).",
          );
        if (byProg.length > 1 && byProg[0][1] / d.students.length > 0.7)
          tip.push(
            Math.round((byProg[0][1] / d.students.length) * 100) +
              "% of students are in one program type (" +
              byProg[0][0] +
              "). Consider growing the others.",
          );
        if (done >= 5 && placed / done < 0.5)
          tip.push(
            "Only " +
              Math.round((placed / done) * 100) +
              "% of completed students are placed.",
          );
        if (c0[3].col && c0[1].col < c0[3].col * 0.9)
          tip.push(
            "Fee collection this month is more than 10% below last month.",
          );
        if (!tip.length)
          tip.push(
            "No major risks found. Keep following the pending fee list.",
          );
        const Sec = (t) => h`<h2>${t}</h2>`,
          sm = { fontSize: 19 };
        return h`<div><div class="row sp"><h2>Dashboard</h2><${RSel} all=${true} v=${rf} set=${setRf}/></div>
${rf === "custom" && h`<div class="row" style=${{ flexWrap: "nowrap", marginTop: 8 }}><input type="date" aria-label="From" value=${ca} onChange=${(e) => setCa(e.target.value)}/><input type="date" aria-label="To" value=${cb} onChange=${(e) => setCb(e.target.value)}/></div>`}
<div class="grid">${[
          ["Revenue booked", money(K.rev)],
          ["Fees collected", money(K.col)],
          ["Pending (this period)", money(pend)],
          ["Collection rate", rate + "%"],
          ["New students", K.nw],
          ["Active students", act.length],
          ["Courses completed", K.cm],
          ["Placed", placed + " of " + done],
        ].map(
          ([l, v]) =>
            h`<div class="card" key=${l}><div class="mut">${l}</div><div class="b" style=${sm}>${v}</div></div>`,
        )}</div>
<div class="mut" style=${{ margin: "6px 0 0" }}>Revenue, pending and new students count students who joined in this period. Fees collected is money received in this period.</div>
${Sec("Focus areas")}<div class="card">${tip.map((x, i) => h`<div key=${i} style=${{ padding: "6px 0", borderTop: i ? "1px solid var(--line)" : "none" }}>${x}</div>`)}</div>
${Sec("Compare periods")}${cmp.map(([n1, a, n2, b]) => h`<div class="card" key=${n1}><div class="mut" style=${{ display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr .8fr", gap: 6 }}><span></span><span>${n1}</span><span>${n2}</span><span>Change</span></div>${CM.map(([l, k, f]) => h`<div key=${l} style=${{ display: "grid", gridTemplateColumns: "1.3fr 1fr 1fr .8fr", gap: 6, padding: "6px 0", borderTop: "1px solid var(--line)", fontSize: 14 }}><span class="mut">${l}</span><span class="b">${f(a[k])}</span><span class="mut">${f(b[k])}</span><span style=${{ color: (a[k] || 0) >= (b[k] || 0) ? "var(--ok)" : "var(--bad)" }}>${dl(a[k], b[k])}</span></div>`)}</div>`)}
${Sec("Students administration")}<div class="card"><div class="mut">${d.students.length} students · ${act.length} active · ${done} completed · ${lng} long absentees</div><div class="mut">${ab} active batches · ${d.batches.length - ab} completed · ${lateB} past planned end date</div>
<div class="b" style=${{ marginTop: 10 }}>Students by program type</div><${Bars} rows=${byProg}/><div class="b" style=${{ marginTop: 10 }}>Active students by domain</div><${Bars} rows=${byDom}/></div>
${Sec("Fees collected")}<div class="card"><div class="b" style=${{ marginBottom: 8 }}>Last 6 months</div><${Trend} rows=${trend}/><div class="b" style=${{ margin: "12px 0 0" }}>By payment mode (this period)</div><${Bars} rows=${mode} fmt=${money}/></div>
<div class="grid" style=${{ gridTemplateColumns: "repeat(3,1fr)" }}>${[
          ["Overdue", money(odAmt) + " (" + od.length + ")"],
          ["Due in 7 days", money(wk)],
          ["No due date", noDue],
        ].map(
          ([l, v]) =>
            h`<div class="card" key=${l}><div class="mut">${l}</div><div class="b" style=${{ fontSize: 15 }}>${v}</div></div>`,
        )}</div>
${Sec("Revenue")}<div class="card"><div class="mut">Average fee per new student: ${K.nw ? money(Math.round(K.rev / K.nw)) : "-"}</div><div class="b" style=${{ marginTop: 10 }}>By domain</div><${Bars} rows=${revDom} fmt=${money}/><div class="b" style=${{ marginTop: 10 }}>By program type</div><${Bars} rows=${revProg} fmt=${money}/></div>
${Sec("Operations")}<div class="card"><div class="b">Attendance by batch (lowest first)</div><${Bars} rows=${bRate.slice(0, 6)} fmt=${(x) => x + "%"}/><div class="b" style=${{ marginTop: 10 }}>Active students per tutor</div><${Bars} rows=${tl}/><div class="mut" style=${{ marginTop: 10 }}>Placement: ${placed} of ${done} completed students placed.</div></div></div>`;
      }