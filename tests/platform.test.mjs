import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { mkdtemp, symlink, cp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID, createHmac, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

test(
  "Airlane operations and passenger workflows",
  { timeout: 120000 },
  async (t) => {
    const root = process.cwd(),
      dir = await mkdtemp(join(tmpdir(), "airlane-test-"));
    const ids = new Map(),
      sent = new Map(),
      failedOnce = new Set(),
      codes = new Map();
    const provider = createServer(async (req, res) => {
      let text = "";
      for await (const fragment of req) text += fragment;
      const body = JSON.parse(text || "{}");
      res.setHeader("Content-Type", "application/json");
      if (req.url.startsWith("/auth/v1/otp")) {
        codes.set(body.phone, "283945");
        return res.end("{}");
      }
      if (req.url.startsWith("/auth/v1/verify")) {
        if (!codes.has(body.phone) || codes.get(body.phone) !== body.token) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ message: "Invalid code" }));
        }
        codes.delete(body.phone);
        const uid = ids.get(body.phone) || randomUUID();
        ids.set(body.phone, uid);
        return res.end(
          JSON.stringify({
            access_token: "test-token",
            token_type: "bearer",
            refresh_token: "refresh",
            expires_in: 3600,
            user: {
              id: uid,
              aud: "authenticated",
              role: "authenticated",
              phone: body.phone.slice(1),
              phone_confirmed_at: new Date().toISOString(),
              app_metadata: {},
              user_metadata: {},
              identities: [],
              created_at: new Date().toISOString(),
            },
          }),
        );
      }
      if (req.url === "/emails") {
        const key = req.headers["idempotency-key"];
        assert.ok(key);
        if (body.subject.startsWith("Retry fixture") && !failedOnce.has(key)) {
          failedOnce.add(key);
          res.statusCode = 503;
          return res.end("{}");
        }
        if (!sent.has(key)) sent.set(key, { id: randomUUID(), ...body });
        return res.end(JSON.stringify({ id: sent.get(key).id }));
      }
      res.statusCode = 404;
      res.end("{}");
    });
    provider.listen(0, "127.0.0.1");
    await once(provider, "listening");
    t.after(() => provider.close());
    const probe = createServer().listen(0, "127.0.0.1");
    await once(probe, "listening");
    const port = probe.address().port;
    await new Promise((ok) => probe.close(ok));
    const origin = "http://127.0.0.1:" + port,
      api = "http://127.0.0.1:" + provider.address().port;
    for (const n of ["node_modules", ".next", "supabase", "public"])
      await symlink(resolve(root, n), join(dir, n));
    await cp(resolve(root, "package.json"), join(dir, "package.json"));
    const password = randomBytes(18).toString("hex"),
      secret = randomBytes(32).toString("base64"),
      hook = randomBytes(32).toString("base64"),
      cron = randomUUID(),
      dbFile = join(dir, "test.sqlite");
    const child = spawn(
      process.execPath,
      [
        "--require",
        resolve(root, "tests/provider-fixture.cjs"),
        resolve(root, "node_modules/next/dist/bin/next"),
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        String(port),
      ],
      {
        cwd: dir,
        env: {
          PATH: process.env.PATH,
          HOME: dir,
          NODE_ENV: "production",
          AIRLANE_SQLITE_PATH: dbFile,
          AIRLANE_SESSION_SECRET: secret,
          AIRLANE_ADMIN_PASSWORD: password,
          SUPABASE_URL: api,
          SUPABASE_PUBLISHABLE_KEY: "test-only",
          TEST_PROVIDER_URL: api,
          RESEND_API_KEY: "test-only",
          AIRLANE_EMAIL_FROM: "rides@example.test",
          AIRLANE_TEST_RECIPIENTS: "qa@example.test",
          CRON_SECRET: cron,
          RESEND_WEBHOOK_SECRET: "whsec_" + hook,
        },
      },
    );
    let logs = "";
    for (const pipe of [child.stdout, child.stderr])
      pipe.on("data", (d) => {
        logs += d;
      });
    t.after(async () => {
      if (child.exitCode === null && child.signalCode === null) {
        const ended = once(child, "exit");
        child.kill();
        await ended;
      }
      await rm(dir, { recursive: true, force: true });
    });
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch(origin + "/api/config")).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
      if (i === 99) throw Error(logs);
    }
    async function call(
      path,
      body,
      cookie = "",
      status = 200,
      method = body === undefined ? "GET" : "POST",
      headers = {},
    ) {
      const r = await fetch(origin + path, {
        method,
        headers: { "content-type": "application/json", cookie, ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await r.text();
      const result = text ? JSON.parse(text) : {};
      assert.equal(r.status, status, path + " " + JSON.stringify(result));
      return { result, cookie: r.headers.get("set-cookie")?.split(";")[0] };
    }
    const op = (mod, action, values, id, revision, cookie = staff) =>
      call("/api/operations/" + mod, { action, values, id, revision }, cookie);
    const list = async (mod, cookie = staff) =>
      (await call("/api/operations/" + mod, undefined, cookie)).result;
    let bootstrap,
      staff,
      operator,
      finance,
      fleet,
      support,
      passenger,
      vehicle,
      otherVehicle,
      driver,
      otherDriver,
      booking,
      second,
      caseId,
      staffId,
      templateId;
    const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const form = {
      tripType: "Airport Pickup",
      airport: "Terminal 2 (T2) · Kempegowda International Airport (BLR)",
      pickup: "Terminal 2",
      drop: "Indiranagar",
      date,
      time: "10:00",
      name: "forged",
      phone: "+919111111111",
      email: "forged@example.test",
      vehicle: "Sedan",
      idempotencyKey: randomUUID(),
    };
    await t.test(
      "Staff authentication, named roles and restricted pages",
      async () => {
        await call("/api/operations/drivers", undefined, "", 401);
        bootstrap = (await call("/api/admin/session", { password })).cookie;
        for (const [name, role] of [
          ["ops", "Super Admin"],
          ["dispatcher", "Operations"],
          ["finance", "Finance"],
          ["fleet", "Fleet"],
          ["help", "Support"],
        ]) {
          const email = name + "@example.test";
          const rec = (
            await op(
              "staff",
              "save",
              { name, email, role, status: "Active", password },
              undefined,
              undefined,
              bootstrap,
            )
          ).result;
          const cookie = (await call("/api/admin/session", { email, password }))
            .cookie;
          if (name === "ops") {
            staff = cookie;
            staffId = rec.id;
          } else if (name === "dispatcher") operator = cookie;
          else if (name === "finance") finance = cookie;
          else if (name === "fleet") fleet = cookie;
          else support = cookie;
        }
        await call("/api/operations/staff", undefined, fleet, 403);
        await call("/api/admin/bookings", undefined, fleet, 401);
      },
    );
    await t.test(
      "Fleet and driver profiles, verification and stale writes",
      async () => {
        for (const suffix of ["A", "B"]) {
          const v = (
            await op("vehicles", "save", {
              registration: "KA01" + suffix,
              category: "Sedan",
              model: "Test sedan",
              status: "Active",
            })
          ).result.id;
          const phone = suffix === "A" ? "+919111111110" : "+919111111112";
          const d = (
            await op("drivers", "save", {
              name: "Driver " + suffix,
              phone,
              whatsapp: phone,
              licence: "DL-" + suffix,
              licence_expiry: "2099-01-01",
              shift_start: "00:00",
              shift_end: "00:00",
              vehicle_id: v,
              status: "Active",
            })
          ).result.id;
          if (suffix === "A") {
            driver = d;
            vehicle = v;
          } else {
            otherDriver = d;
            otherVehicle = v;
          }
        }
        await call(
          "/api/operations/vehicles",
          {
            action: "save",
            id: vehicle,
            revision: 9,
            values: {
              registration: "KA01A",
              category: "Sedan",
              model: "Updated",
              status: "Active",
            },
          },
          staff,
          409,
        );
      },
    );
    async function verify(phone) {
      await call("/api/passenger/request", { phone });
      return (await call("/api/passenger/verify", { phone, code: "283945" }))
        .cookie;
    }
    await t.test(
      "OTP, consented identity, profile data and session ownership",
      async () => {
        await call("/api/bookings", form, "", 401);
        const phone = "+919222222222";
        await call("/api/passenger/request", { phone });
        await call("/api/passenger/verify", { phone, code: "000000" }, "", 401);
        passenger = (
          await call("/api/passenger/verify", { phone, code: "283945" })
        ).cookie;
        await call("/api/passenger/verify", { phone, code: "283945" }, "", 401);
        const profile = {
          name: "Test passenger",
          email: "rider@example.test",
          revision: 1,
          preferences: {
            vehicle: "Sedan",
            passengers: 2,
            luggage: 1,
            bookingUpdates: true,
            locationAccess: false,
          },
          locations: [{ id: "home", label: "Home", address: "Indiranagar" }],
        };
        await call("/api/passenger/profile", profile, passenger);
        await call("/api/passenger/profile", profile, passenger, 409);
        const otherSession = await verify(phone);
        assert.equal(
          (await call("/api/passenger/account", undefined, otherSession)).result
            .account.locations[0].label,
          "Home",
        );
      },
    );
    await t.test(
      "Booking confirmation, duplicate protection, protected lookup",
      async () => {
        booking = (await call("/api/bookings", form, passenger, 201)).result
          .booking;
        assert.equal(booking.email, "rider@example.test");
        assert.equal(booking.phone, "+919222222222");
        assert.equal(booking.idempotencyKey, undefined);
        assert.equal(
          (await call("/api/bookings", form, passenger)).result.duplicate,
          true,
        );
        second = (
          await call(
            "/api/bookings",
            { ...form, idempotencyKey: randomUUID() },
            passenger,
            201,
          )
        ).result.booking;
        await call(
          "/api/bookings/" + booking.id,
          { phone: booking.phone },
          "",
          404,
        );
        const stranger = await verify("+919333333333");
        assert.equal(
          (await call("/api/passenger/history", undefined, stranger)).result
            .bookings.length,
          0,
        );
        await call("/api/bookings/" + booking.id, {}, stranger, 404);
      },
    );
    const dispatch = (
      id,
      revision,
      action,
      d = driver,
      v = vehicle,
      reason = "",
    ) => ({ booking: id, revision, action, driver: d, vehicle: v, reason });
    await t.test(
      "Concurrent dispatch conflicts, reassignment, release and history",
      async () => {
        await call(
          "/api/operations/dispatch",
          dispatch(booking.id, 1, "assign"),
          bootstrap,
          403,
        );
        const pair = await Promise.all(
          [booking, second].map(async (b) => {
            const r = await fetch(origin + "/api/operations/dispatch", {
              method: "POST",
              headers: { cookie: staff, "content-type": "application/json" },
              body: JSON.stringify(dispatch(b.id, 1, "assign")),
            });
            return r.status;
          }),
        );
        assert.deepEqual(pair.toSorted(), [200, 409]);
        if (pair[0] !== 200) [booking, second] = [second, booking];
        await call(
          "/api/operations/dispatch",
          dispatch(booking.id, 1, "assign"),
          staff,
          409,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(booking.id, 2, "assign", otherDriver, otherVehicle),
          staff,
          400,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(
            booking.id,
            2,
            "assign",
            otherDriver,
            otherVehicle,
            "Shift handover",
          ),
          staff,
        );
        const details = (await list("dispatch?id=" + booking.id)).dispatch;
        assert.equal(details.assignments.length, 2);
        assert.equal(details.messages.length, 2);
        assert.match(details.messages[0].href, /^https:\/\/wa.me\//);
        const visible = (
          await call("/api/bookings/" + booking.id, {}, passenger)
        ).result.booking;
        assert.equal(visible.driverName, "Driver B");
        await call(
          "/api/operations/dispatch",
          dispatch(
            booking.id,
            3,
            "release",
            driver,
            vehicle,
            "Schedule change",
          ),
          staff,
        );
        assert.equal(
          (await call("/api/bookings/" + booking.id, {}, passenger)).result
            .booking.driverName ?? null,
          null,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(
            booking.id,
            4,
            "cancel",
            driver,
            vehicle,
            "Passenger request",
          ),
          staff,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(booking.id, 5, "assign"),
          staff,
          409,
        );
        await call("/api/bookings/" + booking.id, {}, passenger, 200, "DELETE");
        assert.equal(
          (await list("dispatch?id=" + booking.id)).dispatch.assignments.length,
          2,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(second.id, 1, "assign"),
          staff,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(
            second.id,
            2,
            "assign",
            driver,
            otherVehicle,
            "Replace vehicle",
          ),
          staff,
        );
        const vehicleChange = (await list("dispatch?id=" + second.id)).dispatch;
        assert.equal(vehicleChange.messages.length, 1);
        assert.match(
          vehicleChange.messages[0].message,
          /Airport transfer assignment/,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(second.id, 3, "start"),
          staff,
        );
        assert.equal(
          (await call("/api/bookings/" + second.id, {}, passenger)).result
            .booking.status,
          "In progress",
        );
        assert.equal(
          (await list("dispatch?status=In+progress")).rows[0].id,
          second.id,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(second.id, 4, "release", driver, vehicle, "Test change"),
          staff,
          409,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(second.id, 4, "complete"),
          staff,
        );
        const completed = (await list("dispatch?id=" + second.id)).dispatch;
        assert.equal(completed.events[0].kind, "completion");
        assert.equal(completed.messages.length, 0);
      },
    );
    await t.test(
      "Versioned templates, preview, approved test recipients and signed delivery receipt",
      async () => {
        const v = {
          event: "confirmation",
          subject: "Ride {{booking_id}}",
          body: "Hello {{passenger_name}}",
        };
        assert.match(
          (await op("templates", "preview", v)).result.body,
          /Sample passenger/,
        );
        await call(
          "/api/operations/templates",
          { action: "preview", values: { ...v, body: "{{secret}}" } },
          staff,
          400,
        );
        await op("templates", "draft", v);
        templateId = (await list("templates")).rows[0].id;
        await op("templates", "activate", {}, templateId);
        await call(
          "/api/operations/templates",
          { action: "test", values: { ...v, recipient: "no@example.test" } },
          staff,
          403,
        );
        await op("templates", "test", { ...v, recipient: "qa@example.test" });
        await call("/api/jobs/notifications", undefined, "", 401);
        await call("/api/jobs/notifications", undefined, "", 200, "GET", {
          authorization: "Bearer " + cron,
        });
        assert.ok(sent.size > 0);
        const delivered = [...sent.values()][0];
        assert.match(delivered.html, /Airlane/);
        const event = {
            type: "email.delivered",
            created_at: new Date().toISOString(),
            data: { email_id: delivered.id },
          },
          id = randomUUID(),
          ts = String(Math.floor(Date.now() / 1000));
        const signature = createHmac("sha256", Buffer.from(hook, "base64"))
          .update(id + "." + ts + "." + JSON.stringify(event))
          .digest("base64");
        await call("/api/resend/events", event, "", 401);
        for (let i = 0; i < 2; i++)
          await call("/api/resend/events", event, "", 200, "POST", {
            "svix-id": id,
            "svix-timestamp": ts,
            "svix-signature": "v1," + signature,
          });
        assert.ok(
          (await list("notifications")).rows.some(
            (r) => r.status === "Delivered",
          ),
        );
      },
    );
    await t.test(
      "Terminals, approved fares, quote immutability, settings and support",
      async () => {
        const terminal = "BLR Test terminal";
        await op("airports", "save", {
          name: terminal,
          area: "BLR",
          meeting_point: "Pickup lane",
          status: "Active",
        });
        const proposal = (
          await op(
            "pricing",
            "propose",
            { category: "Sedan", fare: 1777 },
            undefined,
            undefined,
            finance,
          )
        ).result.id;
        await call(
          "/api/operations/pricing",
          { action: "approve", id: proposal },
          finance,
          409,
        );
        await op("pricing", "approve", {}, proposal);
        assert.equal((await call("/api/config")).result.prices.Sedan, 1777);
        const next = (
          await call(
            "/api/bookings",
            { ...form, idempotencyKey: randomUUID(), airport: terminal },
            passenger,
            201,
          )
        ).result.booking;
        assert.equal(next.fare, 1777);
        assert.equal(
          (await call("/api/bookings/" + second.id, {}, passenger)).result
            .booking.fare,
          1100,
        );
        await op(
          "settings",
          "save",
          { value: "150" },
          "reservation_minutes",
          1,
        );
        assert.equal(
          (await list("settings")).rows.find(
            (row) => row.id === "reservation_minutes",
          ).value,
          "150",
        );
        caseId = (
          await call(
            "/api/passenger/enquiry",
            {
              name: "Test passenger",
              phone: "+919222222222",
              email: "",
              subject: "Test case",
              message: "Please check the pickup point.",
            },
            "",
            201,
          )
        ).result.id;
        await op(
          "support",
          "save",
          {
            status: "Resolved",
            resolution: "Pickup confirmed",
            owner: staffId,
            booking_id: next.id,
          },
          caseId,
          1,
        );
        assert.equal(
          (await list("support?id=" + caseId)).record.status,
          "Resolved",
        );
      },
    );
    await t.test(
      "Itinerary updates, template deactivation and resource history",
      async () => {
        const target = (
          await call(
            "/api/bookings",
            { ...form, idempotencyKey: randomUUID() },
            passenger,
            201,
          )
        ).result.booking;
        await call(
          "/api/operations/dispatch",
          {
            booking: target.id,
            revision: 1,
            action: "update",
            date,
            time: "14:30",
            location: "Updated destination",
            reason: "Passenger changed arrival time",
          },
          staff,
        );
        const changed = (
          await call("/api/bookings/" + target.id, {}, passenger)
        ).result.booking;
        assert.equal(changed.drop, "Updated destination");
        assert.equal(changed.time, "14:30");
        await op("templates", "deactivate", {}, templateId);
        assert.equal(
          (await list("templates?id=" + templateId)).record.active,
          0,
        );
        assert.ok((await list("drivers?id=" + driver)).history.length);
        assert.ok((await list("vehicles?id=" + vehicle)).history.length);
      },
    );
    await t.test("Dashboard search respects staff roles and literal search terms", async () => {
      const endpoint = "/api/admin/dashboard/search?q=";
      await call(endpoint + "Driver", undefined, "", 401);
      await call(endpoint + "Driver", undefined, fleet, 403);
      const result = (await call(endpoint + "Driver", undefined, operator)).result;
      assert(result.matches.some(match => match.href === "/admin/drivers?id=" + driver));
      assert.deepEqual((await call(endpoint + "%25%25", undefined, staff)).result.matches, []);
      await op("staff", "save", {name:"Booking clerk", email:"clerk@example.test", role:"Booking", status:"Active", password}, undefined, undefined, bootstrap);
      const clerk = (await call("/api/admin/session", {email:"clerk@example.test", password})).cookie;
      assert(!(await call(endpoint + "Driver", undefined, clerk)).result.matches.some(match => match.group === "drivers"));
      assert((await call(endpoint + booking.id, undefined, clerk)).result.matches.some(match => match.group === "bookings"));
    });
    await t.test("Booking exports require booking access and include every filtered page", async () => {
      const path = "/api/admin/bookings/export?from=2038-08-09&to=2038-08-09&vehicle=Sedan&q=Export%20fixture&page=2";
      await call(path, undefined, "", 401);
      await call(path, undefined, fleet, 403);
      const db = new DatabaseSync(dbFile);
      try {
        db.exec("PRAGMA busy_timeout=5000");
        const insert = db.prepare("INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,vehicle,fare,status,created_at) VALUES(?,?,'Airport Pickup','BLR','Terminal',?,'2038-08-09','11:00','Export fixture','','',?,500,'Confirmed',?)");
        for (let i = 0; i < 7; i++) insert.run("EXPORT-" + i, randomUUID(), '=Street, "Five"', i === 6 ? "SUV" : "Sedan", new Date().toISOString());
        const response = await fetch(origin + path, {headers:{cookie:operator}});
        assert.equal(response.status, 200);
        assert.match(response.headers.get("content-disposition"), /airlane-bookings.csv/);
        const csv = await response.text();
        assert.equal(csv.split("\r\n").length, 7);
        assert(csv.includes("EXPORT-0") && csv.includes("EXPORT-5") && !csv.includes("EXPORT-6"));
        assert(csv.includes(`"'=Street, ""Five"""`));
      } finally {
        db.prepare("DELETE FROM bookings WHERE id LIKE 'EXPORT-%'").run();
        db.close();
      }
    });
    await t.test("Dashboard ranges reconcile booking states, assignments and route counts", async () => {
      const from = "2037-06-01", to = "2037-06-02";
      const db = new DatabaseSync(dbFile);
      try {
        const insert = db.prepare(
          "INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,vehicle,fare,status,driver_name,driver_phone,vehicle_registration,trip_started_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
        );
        for (const [i, [day, status, assigned, started, drop]] of [
          [from, "Confirmed", 0, false, "City"],
          [from, "Confirmed", 1, false, "City"],
          [to, "Assigned", 3, false, "City"],
          [to, "Assigned", 3, true, "City"],
          [to, "Cancelled", 0, false, "City"],
          [to, "Completed", 3, false, "Station"],
          ["2037-05-31", "Completed", 3, false, "Station"],
        ].entries()) {
          insert.run("DASH-" + i, randomUUID(), "Airport Pickup", "BLR", "Terminal", drop, day, "10:00",
            "Dashboard fixture", "", "", "Sedan", 500, status, assigned ? "Driver" : null, assigned === 3 ? "555" : null,
            assigned === 3 ? "ABC" : null, started ? new Date().toISOString() : null, new Date().toISOString());
        }
        const range = new URLSearchParams({from, to});
        const html = await (await fetch(origin + "/admin?" + range, {headers:{cookie:staff}})).text();
        for (const [name, total, filters] of [
          ["Total Bookings", 6, {}],
          ["Completed Rides", 1, {queue:"Completed"}],
          ["Upcoming Pickups", 3, {queue:"Upcoming", trip:"Airport Pickup"}],
          ["Cancelled Bookings", 1, {queue:"Cancelled"}],
        ]) {
          assert(html.includes('aria-label="' + name + ", " + total + '. View bookings."'));
          assert.equal((await call("/api/admin/bookings?" + new URLSearchParams({from,to,...filters}), undefined, staff)).result.total, total);
        }
        assert(html.includes("50% coverage"));
        for (const [assignment, n] of [["Assigned",2],["Pending",1],["Unassigned",1]]) {
          assert.equal((await call("/api/admin/bookings?" + range + "&assignment=" + assignment, undefined, staff)).result.total, n);
        }
        assert.equal((await call("/api/admin/bookings?" + range + "&pickup=Terminal&drop=City", undefined, staff)).result.total, 5);
      } finally {
        db.prepare("DELETE FROM bookings WHERE id LIKE 'DASH-%'").run();
        db.close();
      }
    });
    if (process.env.AIRLANE_TEST_BROWSER)
      await t.test(
        "Desktop and mobile browser forms, sidebar and passenger verification",
        async () => {
          const { createRequire } = await import("node:module");
          const { chromium } = createRequire(import.meta.url)(
            process.env.AIRLANE_TEST_BROWSER,
          );
          const browser = await chromium.launch({
            executablePath: process.env.AIRLANE_TEST_CHROMIUM,
            headless: true,
          });
          try {
            const ctx = await browser.newContext({
                viewport: { width: 1366, height: 880 },
              }),
              page = await ctx.newPage(),
              errors = [];
            page.setDefaultTimeout(8000);
            page.setDefaultNavigationTimeout(12000);
            page.on("pageerror", (e) => errors.push(e.message));
            await page.goto(origin + "/admin");
            await page.getByLabel("Staff email").fill("ops@example.test");
            await page.getByLabel("Staff password").fill(password);
            const signInResponse = page.waitForResponse(
              (r) =>
                r.url().endsWith("/api/admin/session") &&
                r.request().method() === "POST",
            );
            await page
              .getByRole("button", { name: "Sign in", exact: true })
              .click();
            const login = await signInResponse;
            if (!login.ok()) assert.fail(await login.text());
            await page
              .getByRole("heading", { name: "Dashboard", exact: true })
              .waitFor();
            await checkBookingManagement(page, origin, dbFile);
            await checkDispatchWorkspace(page, origin, dbFile);
            await checkDashboardCardScrolling(page, origin, dbFile);
            const sidebar = page.locator("aside");
            assert.equal(await sidebar.locator("nav a").count(), 18);
            assert.deepEqual(
              await sidebar.locator("nav h2").allTextContents(),
              [
                "Overview",
                "Operations",
                "People",
                "Fleet",
                "Configuration",
                "Communication",
                "Customer Experience",
                "Insights",
                "Administration",
              ],
            );
            assert(
              await sidebar
                .locator("nav a")
                .evaluateAll((links) =>
                  links.every(
                    (link) => getComputedStyle(link).fontWeight === "400",
                  ),
                ),
            );
            await sidebar
              .getByRole("button", { name: "Collapse sidebar" })
              .click();
            assert.equal(
              await sidebar
                .getByRole("link", { name: "Airlane dashboard" })
                .innerText(),
              "",
            );
            assert.equal(
              await sidebar
                .getByRole("link", { name: "Airlane dashboard" })
                .locator("svg use")
                .count(),
              1,
            );
            await sidebar
              .getByRole("button", { name: "Expand sidebar" })
              .click();
            await page.goto(origin + "/admin?date=" + date);
            await page
              .getByRole("heading", { name: "Dashboard", exact: true })
              .waitFor();
            await page.getByRole("button", {name: "Account menu"}).click();
            assert(await page.getByRole("button", {name: "Account menu"}).getAttribute("aria-expanded") === "true");
            await page.keyboard.press("Escape");
            const search = page.getByRole("searchbox");
            await search.fill("Driver A");
            const match = page.locator("[data-search-results]").getByRole("link", {name: "Driver A", exact: true});
            await match.click();
            await page.waitForURL(url => url.pathname === "/admin/drivers" && url.searchParams.get("id") === driver);
            const dashboardUrl = origin + "/admin?date=" + date;
            await page.goto(dashboardUrl);
            for (const period of ["30D", "90D", "7D"]) {
              const link = page.getByRole("navigation", {name: "Booking trend period"}).getByRole("link", {name: period});
              await link.click();
              await page.waitForURL(url => url.searchParams.get("trend") === period.slice(0,-1));
              assert.equal(await link.getAttribute("aria-current"), "page");
              const plot = page.locator('[data-panel="Trends"]');
              const columns = plot.locator("[data-single]");
              const offsets = await columns.evaluateAll(items => items.flatMap(item => {
                const marks = [...item.querySelectorAll("i")].map(el => el.getBoundingClientRect()).filter(rect => rect.height > 0);
                if (!marks.length) return [];
                const label = item.nextElementSibling.getBoundingClientRect();
                return [Math.abs((marks[0].left + marks.at(-1).right - label.left - label.right) / 2)];
              }));
              assert(offsets.length && offsets.every(px => px < 1), period + " bars centred over their dates");
              const bar = columns.last().getByRole("link").first();
              await bar.hover();
              const tip = plot.getByRole("tooltip");
              await tip.waitFor();
              assert.match(await tip.innerText(), /Bookings/);
              assert.match(await tip.innerText(), /Completed/);
              await page.keyboard.press("Escape");
              await tip.waitFor({state:"hidden"});
              await page.emulateMedia({reducedMotion:"reduce"});
              await bar.focus();
              await tip.waitFor();
              assert.equal(await tip.evaluate(el => getComputedStyle(el).animationName), "none");
              await page.emulateMedia({reducedMotion:"no-preference"});
            }
            await page.locator('[data-panel="Trends"] [data-series="completed"]').first().click();
            await page.waitForURL(url => url.pathname === "/admin/bookings" && url.searchParams.get("queue") === "Completed");
            await page.goto(dashboardUrl);
            await page.getByRole("button", {name: "Select dashboard date range"}).click();
            await page.getByRole("button", {name: "Apply range"}).click();
            await page.waitForURL(url => url.searchParams.get("from") === date && url.searchParams.get("to") === date);
            for (const metric of ["Total Bookings", "Completed Rides", "Upcoming Pickups", "Cancelled Bookings"]) {
              const card = page.getByRole("link", {name: new RegExp("^" + metric + ",")});
              const value = Number((await card.locator("strong").innerText()).replaceAll(",", ""));
              await card.click();
              await page.waitForURL(url => url.pathname === "/admin/bookings" && url.searchParams.get("from") === date);
              assert.equal(Number((await page.locator("main h2 small").innerText()).replaceAll(",", "")), value);
              await page.goto(dashboardUrl);
            }
            const route = page.locator('[data-panel="Routes"] ol a').first();
            const routeCount = Number((await route.locator("small").innerText()).split(" ")[0]);
            await route.click();
            await page.waitForURL(url => url.pathname === "/admin/bookings" && url.searchParams.has("pickup"));
            assert.equal(Number(await page.locator("main h2 small").innerText()), routeCount);
            await page.goto(dashboardUrl);
            await page.locator('[data-panel="Bookings"] tbody a').first().click();
            await page.waitForURL(url => url.pathname.startsWith("/admin/bookings/"));
            await page.goto(dashboardUrl);
            for (const [width, height] of [
              [1470, 835],
              [1366, 768],
              [1024, 640],
              [768, 1024],
              [390, 844],
              [320, 568],
              [320, 480],
              [568, 320],
            ]) {
              await page.setViewportSize({ width, height });
              const picker = page.getByRole("group", {
                name: "Dashboard view",
              });
              for (const view of (await picker.isVisible())
                ? ["Overview", "Trends", "Assignments", "Bookings", "Routes"]
                : ["All"]) {
                if (view !== "All")
                  await picker
                    .getByRole("button", { name: view, exact: true })
                    .click();
                assert(
                  await page.evaluate(
                    () =>
                      document.documentElement.scrollWidth <= innerWidth &&
                      document.documentElement.scrollHeight <= innerHeight,
                  ),
                  "Dashboard overflow " + width + "×" + height + " " + view,
                );
              }
              if (
                await page
                  .getByRole("button", { name: "Open navigation" })
                  .isVisible()
              ) {
                await page
                  .getByRole("button", { name: "Open navigation" })
                  .click();
                const drawer = page.getByRole("dialog");
                assert.equal(await drawer.locator("nav a").count(), 18);
                const nav = drawer.locator("nav");
                const first = nav.getByRole("link", {
                  name: "Dashboard",
                  exact: true,
                });
                const last = nav.getByRole("link", {
                  name: "Integrations",
                  exact: true,
                });
                await last.scrollIntoViewIfNeeded();
                assert(
                  await nav.evaluate((el) => el.scrollWidth <= el.clientWidth),
                );
                assert(
                  await last.evaluate((el) => {
                    const rect = el.getBoundingClientRect(),
                      bounds = el.closest("nav").getBoundingClientRect();
                    return (
                      rect.top >= bounds.top && rect.bottom <= bounds.bottom + 1
                    );
                  }),
                );
                await first.scrollIntoViewIfNeeded();
                assert(
                  await drawer.evaluate(
                    (el) =>
                      el.scrollWidth <= el.clientWidth &&
                      el.scrollHeight <= el.clientHeight,
                  ),
                  "Drawer overflow " + width + "×" + height,
                );
                await drawer
                  .getByRole("button", { name: "Close navigation" })
                  .click();
              } else
                assert(
                  await sidebar.evaluate(
                    (el) =>
                      el.scrollWidth <= el.clientWidth &&
                      el.scrollHeight <= el.clientHeight,
                  ),
                  "Sidebar overflow " + width + "×" + height,
                );
            }
            await page.setViewportSize({ width: 1366, height: 880 });
            await page
              .getByRole("link", { name: "Vehicles", exact: true })
              .click();
            await page
              .getByRole("button", { name: "Add vehicle" })
              .click()
              .catch(async (e) => {
                throw new Error(
                  e.message +
                    " Page: " +
                    (await page.locator("body").innerText()).slice(-1800) +
                    " Errors: " +
                    errors.join(" / ") +
                    " Server: " +
                    logs.slice(-1800),
                );
              });
            await page
              .getByLabel("Registration", { exact: true })
              .fill("KA-UI-123");
            await page.getByLabel("Make and model").fill("Browser vehicle");
            await page
              .getByRole("button", { name: "Save", exact: true })
              .click();
            await page.getByRole("cell", { name: "KA-UI-123" }).waitFor();
            await page.goto(origin + "/admin/templates");
            await page.getByRole("button", { name: "Create template" }).click();
            await page
              .getByRole("button", { name: "Preview", exact: true })
              .click();
            await page
              .frameLocator("iframe")
              .getByText("Airlane", { exact: true })
              .waitFor();
            await page.setViewportSize({ width: 390, height: 844 });
            await page.getByRole("button", { name: "Open navigation" }).click();
            await page
              .getByRole("dialog")
              .getByRole("link", { name: "Dispatch" })
              .click();
            await page.getByRole("heading", { name: "Dispatch" }).waitFor();
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            );
            await page.goto(origin + "/profile");
            await page.locator(".mobile-app").getByRole("button", { name: "Sign in", exact: true }).click();
            await page.getByRole("dialog")
              .getByLabel("Indian mobile number")
              .fill("9555555555");
            await page
              .getByRole("button", { name: "Send code", exact: true })
              .click();
            await page
              .locator(".mobile-app")
              .getByLabel("Verification code")
              .fill("283945");
            await page
              .getByRole("button", { name: "Verify code", exact: true })
              .click();
            await page
              .locator(".mobile-app")
              .getByLabel("Full name", { exact: true })
              .fill("UI passenger");
            await page
              .locator(".mobile-app")
              .getByLabel("Booking email")
              .fill("ui@example.test");
            await page
              .getByRole("button", { name: "Save profile", exact: true })
              .click();
            await page.getByText("Profile saved.", { exact: true }).waitFor();
            await ctx.route(/^https:\/\//, (route) => route.abort());
            await page.goto(origin + "/");
            const mobile = page.locator(".mobile-app");
            await mobile
              .getByPlaceholder("Search for your drop location")
              .fill("Indiranagar, Bengaluru");
            await mobile.getByLabel("Travel date").fill(date);
            await mobile.getByLabel("Pickup time").fill("12:00");
            await mobile.getByRole("button", { name: "Find Rides" }).click();
            await mobile
              .getByRole("button", { name: "Continue", exact: true })
              .click();
            const created = page.waitForResponse(
              (r) =>
                r.url().endsWith("/api/bookings") &&
                r.request().method() === "POST",
            );
            await mobile
              .getByRole("button", { name: "Confirm Booking", exact: true })
              .click();
            assert.equal((await created).status(), 201);
            await page.waitForURL(/booking-confirmation\/ALN-/);
            assert.deepEqual(errors, []);
            await page.setViewportSize({ width: 1024, height: 768 });
            for (const [module, choice, heading] of [
              ["pricing", "estimate", "Fare estimation rules"],
              ["staff", "access", "Roles & module-level access"],
              ["audit", "assignments", "Driver assignment changes"],
              ["content", "faqs", "FAQs"],
              ["settings", "email", "Email configuration"],
              ["integrations", "email", "Resend"],
            ]) {
              await page.goto(origin + "/admin/" + module);
              await page
                .getByRole("combobox", { name: "View", exact: true })
                .selectOption(choice);
              await page
                .locator("main")
                .getByRole("heading", { name: heading, exact: true })
                .waitFor();
              assert.equal(
                await sidebar.locator('[aria-current="page"]').count(),
                1,
              );
            }
            for (const width of [1440,768,390]) {
              await page.setViewportSize({width,height:850});
              for(const slug of ["passengers","drivers","vehicles","staff","airports","pricing","notifications","templates","support","reviews","reports","content","audit","settings","integrations"]){
                await page.goto(origin+"/admin/"+slug);
                const heading=page.locator("main h1");await heading.waitFor();assert(await heading.isVisible(),slug);
                assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Overflow in "+slug+" at "+width);
              }
            }
            await page.goto(origin+"/admin/vehicles");
            await page.getByRole("button",{name:"Advanced filters"}).click();
            await page.getByRole("dialog").getByLabel("Search records").fill("KA-UI-123");
            await page.getByRole("button",{name:"Apply filters"}).click();
            await page.getByRole("cell",{name:"KA-UI-123",exact:true}).click();
            await page.getByRole("dialog").getByRole("link",{name:"Open full details"}).click();
            await page.getByRole("heading",{name:"KA-UI-123"}).waitFor();
            const memberCtx = await browser.newContext({
              viewport: { width: 1280, height: 720 },
            });
            const [cookieName, cookieValue] = operator.split("=");
            await memberCtx.addCookies([
              { name: cookieName, value: cookieValue, url: origin },
            ]);
            const member = await memberCtx.newPage();
            await member.goto(origin + "/admin");
            const memberNav = member.locator("aside nav");
            const hrefs = await memberNav
              .locator("a")
              .evaluateAll((links) => links.map((link) => link.pathname));
            assert.equal(new Set(hrefs).size, 18);
            for (const [slug, label] of [
              ["pricing", "Pricing & Fare Management"],
              ["staff", "Staff & Permissions"],
              ["audit", "Audit Logs"],
              ["content", "Content Management"],
              ["settings", "System Settings"],
              ["integrations", "Integrations"],
            ]) {
              await memberNav
                .getByRole("link", { name: label, exact: true })
                .click();
              await member
                .locator("main")
                .getByRole("heading", { name: label, exact: true })
                .waitFor();
              assert(
                await member
                  .getByText(/Your Operations role needs additional access/)
                  .isVisible(),
              );
              assert.equal(
                await memberNav
                  .getByRole("link", { name: label, exact: true })
                  .getAttribute("aria-current"),
                "page",
              );
              assert.equal(
                (
                  await member.request.get(origin + "/api/operations/" + slug)
                ).status(),
                403,
              );
            }
            await memberCtx.close();
            await ctx.close();
          } finally {
            await browser.close();
          }
        },
      );
    await t.test(
      "Legacy ownership recovery, cancellation requests and cross-origin protection",
      async () => {
        const db = new DatabaseSync(dbFile),
          id = "ALN-LEGACY-" + randomUUID();
        try {
          db.prepare(
            "INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,vehicle,fare,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          ).run(
            id,
            randomUUID(),
            form.tripType,
            form.airport,
            form.pickup,
            form.drop,
            date,
            "08:00",
            "Guest",
            booking.phone,
            "legacy@example.test",
            "Sedan",
            900,
            "Confirmed",
            new Date().toISOString(),
          );
        } finally {
          db.close();
        }
        await call("/api/bookings/" + id, { phone: booking.phone });
        await call("/api/passenger/claim", { id }, passenger);
        await call("/api/bookings/" + id, { phone: booking.phone }, "", 404);
        assert.ok(
          (
            await call(
              "/api/passenger/history?filter=upcoming",
              undefined,
              passenger,
            )
          ).result.bookings.some((b) => b.id === id),
        );
        const request = { id, reason: "Flight moved" };
        const first = (
          await call("/api/passenger/cancellation-request", request, passenger)
        ).result;
        assert.equal(
          first.reference,
          (
            await call(
              "/api/passenger/cancellation-request",
              request,
              passenger,
            )
          ).result.reference,
        );
        await call(
          "/api/operations/vehicles",
          { action: "save", values: {} },
          staff,
          403,
          "POST",
          { origin: "https://other.example" },
        );
      },
    );
    await t.test(
      "Failed delivery, manual retry and idempotent provider acceptance",
      async () => {
        await op("templates", "test", {
          event: "update",
          subject: "Retry fixture",
          body: "Hello {{passenger_name}}",
          recipient: "qa@example.test",
        });
        const jobs = await list("notifications");
        let found;
        for (const r of jobs.rows.filter(
          (r) => r.recipient === "qa@example.test",
        )) {
          const item = await list("notifications?id=" + r.id);
          if (item.history.some((a) => a.result === "Failed")) {
            found = r;
            break;
          }
        }
        assert.ok(found);
        await op("notifications", "retry", {}, found.id);
        await call("/api/jobs/notifications", undefined, "", 200, "GET", {
          authorization: "Bearer " + cron,
        });
        const job = await list("notifications?id=" + found.id);
        assert.equal(job.record.status, "Accepted");
        assert.deepEqual(
          job.history.map((a) => a.result),
          ["Accepted", "Failed"],
        );
      },
    );
    await t.test(
      "Support case scope, scheduling eligibility and template fallback",
      async () => {
        await call(
          "/api/operations/support?id=" + caseId,
          undefined,
          support,
          404,
        );
        await call("/api/operations/passengers", undefined, support, 403);
        assert.ok(
          !(await list("support", support)).rows.some((r) => r.id === caseId),
        );
        const vehicles = await list("vehicles");
        const fleetUnit = vehicles.rows.find((r) => r.id === vehicle);
        await op(
          "vehicles",
          "save",
          { ...fleetUnit, status: "Maintenance" },
          vehicle,
          fleetUnit.revision,
        );
        const target = (
          await call(
            "/api/bookings",
            { ...form, idempotencyKey: randomUUID() },
            passenger,
            201,
          )
        ).result.booking;
        await call(
          "/api/operations/dispatch",
          dispatch(target.id, 1, "assign"),
          staff,
          409,
        );
        const view = (await list("dispatch?id=" + target.id)).dispatch;
        assert.equal(
          view.vehicles.find((r) => r.id === vehicle).availability,
          "Maintenance",
        );
        const dir = (await list("drivers?id=" + driver)).record;
        await op(
          "drivers",
          "save",
          { ...dir, shift_start: "20:00", shift_end: "06:00" },
          driver,
          dir.revision,
        );
        await call(
          "/api/operations/dispatch",
          dispatch(target.id, 1, "assign", driver, otherVehicle),
          staff,
          409,
        );
        const notice = (await list("notifications?q=" + target.id)).rows[0];
        assert.equal(notice.template_version, 0);
      },
    );
    await t.test(
      "Dashboard and booking pagination include all matching legacy rows",
      async () => {
        const db = new DatabaseSync(dbFile),
          date = "2036-01-15";
        try {
          db.exec("BEGIN");
          const insert = db.prepare(
            "INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,vehicle,fare,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          );
          for (let i = 0; i < 1005; i++)
            insert.run(
              "PAGE-" + String(i).padStart(4, "0"),
              randomUUID(),
              form.tripType,
              form.airport,
              form.pickup,
              form.drop,
              date,
              "10:00",
              "Pagination fixture",
              "",
              "",
              "Sedan",
              1200,
              "Confirmed",
              new Date().toISOString(),
            );
          db.exec("COMMIT");
        } finally {
          db.close();
        }
        const result = (
          await call(
            "/api/admin/bookings?q=Pagination&date=" + date + "&page=51",
            undefined,
            staff,
          )
        ).result;
        assert.equal(result.total, 1005);
        assert.equal(result.bookings.length, 5);
        const html = await (
          await fetch(origin + "/admin?date=" + date, {
            headers: { cookie: staff },
          })
        ).text();
        assert.doesNotMatch(html, /Unable to load this workspace view/);
        assert.match(html, /1,005|1005/);
      },
    );
    await t.test(
      "Local testimonials upgrade preserves previously migrated reviews",
      async () => {
        const db = new DatabaseSync(dbFile);
        const legacyReview = randomUUID();
        try {
          db.exec("BEGIN IMMEDIATE");
          db.exec("ALTER TABLE testimonials DROP COLUMN photo_webp");
          db.prepare(
            "INSERT INTO testimonials(id,first_name,story,rating,allow_publication,moderation) VALUES(?,?,?,?,?,?)",
          ).run(
            legacyReview,
            "Earlier rider",
            "Earlier review",
            4,
            0,
            "Rejected",
          );
          db.prepare("DELETE FROM platform_migrations WHERE id=?").run(
            "sqlite-testimonial-photo-v1",
          );
          db.exec("COMMIT");
        } finally {
          db.close();
        }
        assert.deepEqual(
          (await call("/api/config")).result.website.reviews,
          [],
        );
        assert.equal(
          (await list("reviews?id=" + legacyReview)).record.story,
          "Earlier review",
        );
      },
    );
    await t.test(
      "Moderation, publication consent and passenger feedback",
      async () => {
        const approved = randomUUID(),
          privateId = randomUUID();
        const photoForm = new FormData();
        photoForm.set(
          "testimonial",
          JSON.stringify({
            id: approved,
            firstName: "Fixture",
            story: "A clear airport pickup",
            rating: 4,
            allowPublication: true,
          }),
        );
        const png = await (
          await import("sharp")
        )
          .default({
            create: { width: 8, height: 8, channels: 3, background: "#654321" },
          })
          .png()
          .toBuffer();
        photoForm.set(
          "photo",
          new Blob([png], { type: "image/png" }),
          "trip.png",
        );
        assert.equal(
          (
            await fetch(origin + "/api/testimonials", {
              method: "POST",
              headers: { cookie: passenger, origin },
              body: photoForm,
            })
          ).status,
          204,
        );
        const photoUrl = origin + "/api/testimonials/" + approved + "/photo";
        assert.equal((await fetch(photoUrl)).status, 404);
        await call(
          "/api/testimonials",
          {
            id: privateId,
            firstName: "Fixture",
            story: "A clear airport pickup",
            rating: 4,
            allowPublication: false,
          },
          passenger,
          204,
        );
        const website = async () => (await call("/api/config")).result.website;
        assert.equal((await website()).reviews.length, 0);
        await call("/api/operations/reviews", undefined, support, 403);
        await op("reviews", "approve", {}, approved, 1);
        assert.equal(
          (await fetch(photoUrl)).headers.get("content-type"),
          "image/webp",
        );
        assert.equal((await website()).reviews[0].rating, 4);
        assert.match(
          await (await fetch(origin + "/")).text(),
          /A clear airport pickup/,
        );
        await call(
          "/api/operations/reviews",
          { action: "approve", id: privateId, revision: 1 },
          staff,
          409,
        );
        assert.equal((await list("reviews?status=Pending")).rows.length, 1);
        const rider = (await list("passengers?q=rider@example.test")).rows[0];
        assert.equal(
          (await list("passengers?id=" + rider.id)).related.length,
          2,
        );
        await op("reviews", "reject", {}, approved, 2);
        assert.equal((await fetch(photoUrl)).status, 404);
        assert.equal((await website()).reviews.length, 0);
      },
    );
    await t.test(
      "Published page copy, metadata, FAQ validation and fallback",
      async () => {
        await call("/api/operations/content", undefined, support, 403);
        const values = {
          title: "Meet your airport team",
          body: "Your local airport transfer guide.",
          seo_title: "Airport pickup guide",
          seo_description: "Local terminal information.",
        };
        for (const page of [
          "home",
          "about",
          "services",
          "terms",
          "privacy",
          "banner",
          "faqs",
        ]) {
          const copy =
            page === "faqs"
              ? {
                  ...values,
                  body: "Where is my car?\nCheck the pickup details.",
                }
              : values;
          await op("content", "publish", copy, page, 1);
          assert.equal(
            (await call("/api/config")).result.website.copy[page].body,
            copy.body,
          );
        }
        assert.match(
          await (await fetch(origin + "/about-airlane")).text(),
          /Airport pickup guide/,
        );
        await call(
          "/api/operations/content",
          { action: "publish", id: "faqs", revision: 2, values },
          staff,
          400,
        );
        await op("content", "unpublish", {}, "home", 2);
        assert.equal(
          (await call("/api/config")).result.website.copy.home,
          undefined,
        );
      },
    );
    await t.test(
      "Driver and vehicle documents, vehicle service history and booking eligibility",
      async () => {
        const payload = {
          document_type: "Permit",
          reference: "QA-251",
          expires_on: date,
          file_name: "permit.pdf",
          file_data: Buffer.from("%PDF-1.4\nfixture").toString("base64"),
        };
        for (const [mod, owner] of [
          ["vehicles", vehicle],
          ["drivers", driver],
        ]) {
          const endpoint = "/api/operations/" + mod + "/documents";
          const added = (
            await call(endpoint, { ...payload, owner }, fleet, 201)
          ).result.id;
          await call(endpoint + "?id=" + added, undefined, support, 403);
          const file = await fetch(origin + endpoint + "?id=" + added, {
            headers: { cookie: fleet },
          });
          assert.equal(file.status, 200);
          assert.equal(
            file.headers.get("content-type"),
            "application/octet-stream",
          );
          assert.equal(await file.text(), "%PDF-1.4\nfixture");
          assert.equal((await list(mod + "?id=" + owner)).related[0].id, added);
        }
        await op(
          "vehicles",
          "logService",
          {
            serviced_on: date,
            description: "New front tyres",
            next_service_on: "",
          },
          vehicle,
        );
        assert.equal(
          (await list("vehicles?id=" + vehicle)).maintenance[0].description,
          "New front tyres",
        );
        assert((await list("drivers?id=" + driver)).history.length);
        const entry = (await list("vehicles?id=" + vehicle)).record;
        await op(
          "vehicles",
          "save",
          {
            ...entry,
            status: "Active",
            insurance_expiry: "2001-01-01",
            permit_expiry: "",
          },
          vehicle,
          entry.revision,
        );
        const details = (await list("dispatch?id=" + second.id)).dispatch;
        assert.equal(
          details.vehicles.find((v) => v.id === vehicle).availability,
          "Insurance expired",
        );
      },
    );
    await t.test(
      "Approved route, waiting, night and promotion rules feed a protected booking quote",
      async () => {
        const terminal = (await list("airports")).rows.find(
          (r) => r.name === form.airport,
        );
        const route = (
          await op("airports", "saveRoute", {
            airport_id: terminal.id,
            city: "Bengaluru",
            location: "Station test",
            distance_km: 36,
            travel_minutes: 65,
            status: "Active",
          })
        ).result.id;
        assert.equal(
          (await list("airports?view=routes&id=" + route)).record
            .travel_minutes,
          65,
        );
        const proposal = (
          await op(
            "pricing",
            "propose",
            {
              category: "Sedan",
              fare: 1000,
              ["route:" + route]: 900,
              airport_charge: 70,
              night_charge: 80,
              waiting_charge: 25,
              discount: 40,
            },
            undefined,
            undefined,
            finance,
          )
        ).result.id;
        await op("pricing", "approve", {}, proposal);
        await op("settings", "save", { value: "0" }, "tax_percent", 0);
        const input = {
          ...form,
          drop: "Station test",
          time: "23:00",
          waitingBlocks: 2,
          idempotencyKey: randomUUID(),
        };
        await call(
          "/api/bookings",
          { ...input, expectedFare: 900 },
          passenger,
          409,
        );
        const ride = (
          await call(
            "/api/bookings",
            { ...input, expectedFare: 1060 },
            passenger,
            201,
          )
        ).result.booking;
        assert.equal(ride.fare, 1060);
        assert.equal(ride.taxPercent, 0);
        assert.equal(ride.fareBreakdown.waitingMinutes, 30);
        const snapshot = (
          await call("/api/bookings/" + second.id, {}, passenger)
        ).result.booking;
        assert.equal(snapshot.fare, 1100);
        assert.equal(snapshot.taxPercent, 5);
      },
    );
    await t.test(
      "Reminder deduplication, welcome delivery and booking-scoped custom email",
      async () => {
        const slot = new Date(
          Date.now() + 7 * 3600000 + 19800000,
        ).toISOString();
        const ride = (
          await call(
            "/api/bookings",
            {
              ...form,
              date: slot.slice(0, 10),
              time: slot.slice(11, 16),
              idempotencyKey: randomUUID(),
            },
            passenger,
            201,
          )
        ).result.booking;
        const cronCall = () =>
          call("/api/jobs/notifications", undefined, "", 200, "GET", {
            authorization: "Bearer " + cron,
          });
        await cronCall();
        await cronCall();
        const jobs = () => list("notifications?q=" + ride.id);
        assert.equal(
          (await jobs()).rows.filter((r) => r.kind === "reminder").length,
          1,
        );
        const custom = (
          await op("templates", "draft", {
            event: "custom",
            subject: "Pickup instructions {{booking_id}}",
            body: "Hi {{passenger_name}}, meet us at {{pickup_location}}.",
          })
        ).result.id;
        await op("templates", "activate", {}, custom);
        const alternate = (
          await op("templates", "draft", {
            event: "custom",
            subject: "Meeting point {{booking_id}}",
            body: "See you at {{pickup_location}}.",
          })
        ).result.id;
        await op("templates", "activate", {}, alternate);
        await op(
          "settings",
          "save",
          { value: "desk@example.test" },
          "email_reply_to",
          0,
        );
        await op("templates", "sendCustom", { booking_id: ride.id }, custom);
        await op("templates", "sendCustom", { booking_id: ride.id }, custom);
        await op("templates", "sendCustom", { booking_id: ride.id }, alternate);
        await cronCall();
        const sentCustom = (await jobs()).rows.filter(
          (r) => r.kind === "custom",
        );
        assert.equal(sentCustom.length, 2);
        assert.equal(sentCustom[0].recipient, "rider@example.test");
        assert(
          [...sent.values()].some(
            (mail) => mail.subject === "Welcome to Airlane",
          ),
        );
        assert(
          [...sent.values()].some(
            (mail) =>
              mail.subject === "Pickup instructions " + ride.id &&
              mail.reply_to === "desk@example.test",
          ),
        );
        assert(
          [...sent.values()].some(
            (mail) => mail.subject === "Meeting point " + ride.id,
          ),
        );
      },
    );
    await t.test(
      "Account blocking, support notes, staff history and integration health",
      async () => {
        const rider = (await list("passengers?q=rider@example.test")).rows[0];
        await call(
          "/api/operations/passengers",
          {
            id: rider.id,
            revision: rider.revision,
            action: "block",
            reason: "Account review",
          },
          staff,
        );
        await call("/api/passenger/history", undefined, passenger, 401);
        assert.equal(
          (await list("passengers?status=Blocked")).rows[0].id,
          rider.id,
        );
        await call(
          "/api/operations/passengers",
          {
            id: rider.id,
            revision: rider.revision + 1,
            action: "unblock",
            reason: "Review complete",
          },
          staff,
        );
        passenger = await verify(rider.phone);
        assert((await list("support?id=" + caseId)).related.length > 0);
        assert((await list("staff?id=" + staffId)).related.length > 0);
        const integrations = (await list("integrations")).rows;
        assert.equal(
          integrations.find((r) => r.service === "Resend").status,
          "Configured",
        );
        await call("/api/operations/integrations", undefined, fleet, 403);
      },
    );
    await t.test(
      "All report groups and downloadable CSV and Excel workbooks",
      async () => {
        for (const kind of [
          "bookings",
          "trips",
          "revenue",
          "cancellations",
          "drivers",
          "vehicles",
          "passengers",
          "routes",
        ]) {
          const query = new URLSearchParams({ kind, from: date, to: date });
          const rows = (await list("reports?" + query)).rows;
          assert(rows.length > 0, kind);
          for (const format of ["csv", "xlsx"]) {
            const path =
              "/api/operations/reports/export?" + query + "&format=" + format;
            const response = await fetch(origin + path, {
              headers: { cookie: finance },
            });
            assert.equal(response.status, 200, kind + " " + format);
            if (format === "xlsx") {
              const { unzipSync, strFromU8 } = await import("fflate");
              const files = unzipSync(
                new Uint8Array(await response.arrayBuffer()),
              );
              assert.match(
                strFromU8(files["xl/worksheets/sheet1.xml"]),
                /<row r="2"/,
              );
            } else assert.match(await response.text(), /rides/);
          }
        }
        await call(
          "/api/operations/reports/export?format=csv",
          undefined,
          support,
          403,
        );
      },
    );
    await t.test(
      "Navigation views use live records and respect staff access",
      async () => {
        const admins = await list("staff?section=admins");
        assert(
          admins.rows.length > 0 &&
            admins.rows.every((r) => r.role === "Super Admin"),
        );
        const log = await list("staff?section=activity&q=staff.signin");
        assert(
          log.rows.length > 0 &&
            log.rows.every((r) => r.action === "staff.signin"),
        );
        const assignments = await list("audit?section=assignments");
        assert(assignments.rows.some((r) => r.action === "reassignment"));
        assert(
          assignments.rows.every((r) =>
            ["assignment", "reassignment", "release"].includes(r.action),
          ),
        );
        assert.deepEqual(
          (await list("settings?section=currency")).rows
            .map((r) => r.id)
            .sort(),
          ["currency", "tax_percent"],
        );
        assert.deepEqual(
          (await list("integrations?section=maps")).rows.map((r) => r.service),
          ["Google Maps"],
        );
        assert.equal((await list("content?section=seo")).total, 5);
        assert.ok((await list("pricing?section=estimate")).liveRates.Sedan > 0);
        const restricted = await fetch(origin + "/admin/bookings", {
          headers: { cookie: fleet },
        });
        assert.match(
          await restricted.text(),
          /Your Fleet role needs additional access/,
        );
      },
    );
    await t.test("Directory records, permissions, invitation redemption and editorial drafts", async()=>{
      const created=(await op("passengers","save",{name:"Directory passenger",phone:"+919811119812",email:"directory@example.test"})).result;
      const directory=await list("passengers?q=directory&booked=No+bookings");
      assert.equal(directory.rows[0].id,created.id);
      assert.equal(directory.metrics[0].value,1);
      const registration = directory.rows[0].created_at.slice(0, 10);
      assert.equal((await list("passengers?q=directory&activeSince=" + registration)).rows[0].id, created.id);
      assert.equal((await list("passengers?q=directory&activeSince=2099-12-31")).total, 0);
      assert.equal((await list("drivers?from=2010-01-01&to=2010-01-02")).total, 0);
      await call("/api/operations/passengers",{action:"save",values:{name:"Duplicate",phone:"+919811119812",email:""}},staff,409);
      await op("staff","permissions",{role:"Finance",module:"reports",permissions:["view"],previous:null});
      assert.equal((await fetch(origin+"/api/operations/reports/export?format=csv",{headers:{cookie:finance}})).status,403);
      await op("staff","permissions",{role:"Finance",module:"reports",permissions:["view","export"],previous:'["view"]'});
      const invitation=(await op("staff","invite",{name:"Invited member",email:"invite-test@example.test",role:"Fleet"})).result;
      const credentials={token:invitation.invitation.split("#")[1],password};
      await call("/api/admin/invitation",credentials);
      await call("/api/admin/invitation",credentials,"",400);
      const member=await call("/api/admin/session",{email:"invite-test@example.test",password});
      assert(member.cookie);
      const page=(await list("content?id=about")).record;
      const draft={title:"Draft only",body:"Preview this proposed change."};
      await op("content","draft",draft,"about",page.revision);
      let copy=await list("content?id=about");
      assert.equal(copy.record.title,page.title);assert.equal(copy.history[0].title,draft.title);
      await op("content","publish",draft,"about",copy.record.revision);
      assert.equal((await call("/api/config")).result.website.copy.about.title,draft.title);
      const changes=await list("audit?action=content.publish&target=about");
      assert(changes.rows.length);
      assert((await list("audit?id="+changes.rows[0].id)).related[0].after_values.includes("Draft only"));
      assert.equal((await fetch(origin+"/api/operations/audit/export",{headers:{cookie:operator}})).status,403);
      const area=(await op("airports","saveArea",{name:"North",city:"Bengaluru",description:"North service area",status:"Active"})).result;
      assert.equal((await list("airports?view=areas&id="+area.id)).record.name,"North");
      const place=(await op("airports","saveLocation",{name:"Station",city:"Bengaluru",kind:"Railway Station",address:"Station Road",status:"Active",latitude:12.97,longitude:77.59})).result;
      assert.equal((await list("airports?view=locations&kind=Railway+Station")).rows[0].id,place.id);
      const ticket=(await op("support","createCase",{name:"Customer",phone:"+919822221111",email:"case@example.test",topic:"Receipt",priority:"High",message:"Please check my itinerary."})).result;
      await op("support","note",{message:"Checking the itinerary."},ticket.id,1);
      await op("support","reply",{message:"Your itinerary is ready."},ticket.id,2);
      const conversation=await list("support?id="+ticket.id);
      assert.equal(conversation.related.length,2);assert(conversation.related.some(n=>n.visibility==="Internal"));
      assert((await list("notifications?q=case@example.test")).rows.some(r=>r.kind==="support_response"));
      const upload={owner:ticket.id,document_type:"Receipt",reference:"receipt",expires_on:"",file_name:"receipt.pdf",file_data:Buffer.from("%PDF-1.4 test").toString("base64")};
      const attachment=(await call("/api/operations/support/documents",upload,staff,201)).result;
      assert.equal((await fetch(origin+"/api/operations/support/documents?id="+attachment.id,{headers:{cookie:staff}})).status,200);
    });
    await t.test("Scheduled fares, one-use coupons, document reviews and service health", async()=>{
      const settings={category:"Hatchback",fare:500,starts_on:date,ends_on:date,promo_name:"Airport welcome",coupon_code:"ONE-RIDE",discount_type:"Percentage",promo_value:20,maximum_discount:80,usage_limit:1,starts:date,ends:date,extra_stop:50};
      const proposed=(await op("pricing","propose",settings,undefined,undefined,finance)).result;
      await op("pricing","approve",{},proposed.id,undefined,staff);
      const duplicate=(await op("pricing","propose",settings,undefined,undefined,finance)).result;
      await call("/api/operations/pricing",{action:"approve",id:duplicate.id},staff,409);
      const order={...form,vehicle:"Hatchback",date,stops:["Station Road"],coupon:"ONE-RIDE",expectedFare:470,idempotencyKey:randomUUID()};
      const placed=(await call("/api/bookings",order,passenger,201,"POST",{"x-forwarded-for":"promo-fixture"})).result;
      assert.equal(placed.booking.fareBreakdown.rateId,proposed.id);
      assert.equal(placed.booking.fareBreakdown.couponDiscount,80);
      const replay=(await call("/api/bookings",order,passenger,200,"POST",{"x-forwarded-for":"promo-fixture"})).result;
      assert.equal(replay.booking.id,placed.booking.id);
      await call("/api/bookings",{...order,idempotencyKey:randomUUID()},passenger,409,"POST",{"x-forwarded-for":"promo-fixture"});
      const upload={owner:vehicle,document_type:"Inspection",reference:"Fleet check",expires_on:"",file_name:"inspection.pdf",file_data:Buffer.from("%PDF-1.4 example").toString("base64")};
      const doc=(await call("/api/operations/vehicles/documents",upload,staff,201)).result;
      await call("/api/operations/vehicles/documents",{id:doc.id,owner:vehicle,previous:"Pending",status:"Verified"},staff,200,"PATCH");
      const replacement=(await call("/api/operations/vehicles/documents",{...upload,replaces:doc.id},staff,201)).result;
      await call("/api/operations/vehicles/documents",{...upload,replaces:doc.id},staff,409);
      assert((await list("vehicles?id="+vehicle)).related.some(d=>d.id===replacement.id && d.verification==="Pending"));
      const check=(await op("integrations","check",{},"operational-database")).result;
      assert.equal(check.result,"Connected");
      assert.equal((await list("integrations?id=operational-database")).record.check_result,"Connected");
      const chart=await list("reports?kind=bookings&vehicle=Hatchback&from="+date+"&to="+date);
      assert(chart.rows.every(r=>r.vehicle==="Hatchback"));assert(chart.trend.length);
    });
    await t.test(
      "All staff screens, report reconciliation, audit, revocation and sign-out",
      async () => {
        for (const slug of [
          "",
          "bookings",
          "dispatch",
          "drivers",
          "vehicles",
          "passengers",
          "airports",
          "pricing",
          "support",
          "reports",
          "templates",
          "notifications",
          "audit",
          "staff",
          "settings",
          "reviews",
          "content",
          "integrations",
        ]) {
          const res = await fetch(origin + "/admin/" + slug, {
            headers: { cookie: staff },
          });
          assert.equal(res.status, 200, slug);
          assert.doesNotMatch(
            await res.text(),
            /Something went wrong|Internal Server Error|Unable to load this workspace view/,
          );
        }
        const db = new DatabaseSync(dbFile);
        try {
          const count = db
            .prepare("SELECT COUNT(*) AS n FROM bookings WHERE date=?")
            .get(date).n;
          const report = await list("reports?from=" + date + "&to=" + date);
          assert.equal(
            report.rows.reduce((s, r) => s + Number(r.rides), 0),
            count,
          );
          assert.ok(
            (await list("audit?q=reassignment")).rows.some(
              (e) => e.action === "reassignment",
            ),
          );
          const member = db
            .prepare("SELECT * FROM staff_profiles WHERE role='Fleet'")
            .get();
          await op(
            "staff",
            "save",
            { ...member, status: "Inactive" },
            member.id,
            member.revision,
          );
          await call("/api/operations/drivers", undefined, fleet, 401);
        } finally {
          db.close();
        }
        await call("/api/passenger/logout", {}, passenger);
        await call("/api/passenger/history", undefined, passenger, 401);
      },
    );
  },
);

async function checkDashboardCardScrolling(page, origin, dbFile) {
  const day = "2038-10-12";
  const db = new DatabaseSync(dbFile);
  try {
    db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
    const insert = db.prepare(`INSERT INTO bookings
      (id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,vehicle,fare,status,created_at)
      VALUES(?,?,'Airport Pickup','BLR','Terminal',?,?,'10:00','Card fixture','','','Sedan',500,'Confirmed',?)`);
    const stamp = "2038-10-01T00:00:00.000Z";
    for (let i = 0; i < 57; i++) {
      const suffix = String(i).padStart(2, "0");
      insert.run("CARD-" + suffix, randomUUID(), "Stop " + suffix, day, stamp);
    }
    db.exec("COMMIT");
    for (const [width, height] of [[1366,768], [390,844]]) {
      await page.setViewportSize({ width, height });
      await page.goto(origin + "/admin?date=" + day);
      const picker = page.getByRole("group", { name:"Dashboard view" });
      for (const [tab, label, rowSelector] of [
        ["Bookings", "Recent bookings list", "tbody a"], ["Routes", "Top routes list", "ol a"],
      ]) {
        if (await picker.isVisible()) await picker.getByRole("button", { name:tab, exact:true }).click();
        const list = page.getByRole("region", { name:label });
        const panel = page.locator('[data-panel="' + tab + '"] section');
        const header = panel.locator("header");
        const start = await header.boundingBox();
        const box = await panel.boundingBox();
        const inset = await page.locator("main").evaluate(el => parseFloat(getComputedStyle(el).paddingBottom));
        assert(Math.abs(box.y + box.height - (height - inset)) < 2, tab + " fills the available height");
        assert(await list.evaluate(el => el.scrollHeight > el.clientHeight && el.clientHeight > 40));
        for (const total of [50,57]) {
          await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
          await list.locator(rowSelector).nth(total - 1).waitFor({ state: "attached" });
        }
        const rows = list.locator(rowSelector);
        assert.equal(new Set(await rows.evaluateAll(links => links.map(link => link.href))).size, 57);
        assert.equal(await list.getByRole("button", {name:"Load more"}).count(), 0);
        await rows.last().scrollIntoViewIfNeeded();
        assert.equal((await header.boundingBox()).y, start.y);
        if (tab === "Bookings") {
          const sticky = await list.locator("thead th").first().boundingBox();
          assert(Math.abs(sticky.y - (await list.boundingBox()).y) < 2);
        }
        assert.equal(await page.evaluate(() => scrollY), 0);
        assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
      }
    }
  } finally {
    if (db.isTransaction) db.exec("ROLLBACK");
    db.prepare("DELETE FROM bookings WHERE date=? AND id LIKE 'CARD-%'").run(day);
    db.close();
  }
  await page.setViewportSize({width:1366,height:880});
  await page.goto(origin + "/admin");
}

async function checkBookingManagement(page, origin, dbFile) {
  const db = new DatabaseSync(dbFile);
  const url = origin + "/admin/bookings?date=2038-09-04&q=Drawer";
  const id = "DRAWER-15";
  try {
    db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
    const insert = db.prepare("INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,vehicle,fare,status,created_at) VALUES(?,?,'Airport Pickup','BLR','Terminal 2','City','2038-09-04','10:00','Drawer fixture','','','Sedan',500,'Confirmed',?)");
    for (let i = 0; i < 16; i++) insert.run("DRAWER-" + String(i).padStart(2, "0"), randomUUID(), new Date().toISOString());
    db.exec("COMMIT");
    await page.goto(url);
    const table = page.getByRole("table", {name:"Booking records"});
    assert.equal(await table.locator("tbody tr").count(), 15);
    await page.getByText("Showing 1–15 of 16 bookings", {exact:true}).waitFor();
    assert.equal(await page.getByText("Summary period", {exact:true}).count(), 0);
    const overview = page.getByRole("button", {name:"Quick overview"});
    const metrics = page.getByRole("link", {name:/^Total Bookings,/});
    assert.equal(await metrics.count(), 0);
    await overview.click();
    await metrics.waitFor();
    await overview.click();
    assert.equal(await metrics.count(), 0);
    const filterButton = page.getByRole("button", {name:"Advanced filters", exact:true});
    const filterPanel = page.getByRole("dialog", {name:"Advanced filters"});
    await filterButton.click();
    await filterPanel.getByLabel("Search bookings").fill("discard this change");
    await page.keyboard.press("Escape");
    await filterPanel.waitFor({state:"hidden"});
    await filterButton.click();
    assert.equal(await filterPanel.getByLabel("Search bookings").inputValue(), "Drawer");
    await filterPanel.getByRole("button", {name:"Cancel", exact:true}).click();
    await page.getByRole("link", {name:"Next page"}).click();
    const record = table.getByRole("link", {name:"View booking " + id});
    await record.waitFor();
    await page.getByText("Showing 16–16 of 16 bookings", {exact:true}).waitFor();
    await record.focus();
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog", {name:"Booking Details"});
    await panel.waitFor();
    assert.match(await panel.innerText(), /Awaiting driver assignment/);
    await page.keyboard.press("Escape");
    await panel.waitFor({state:"hidden"});
    assert.match(page.url(), /page=2/);
    await table.getByRole("link", {name:"Open booking details for " + id}).click();
    await panel.waitFor();
    await panel.getByRole("button", {name:"Edit booking"}).click();
    await panel.getByLabel("Drop-off address").fill("City station");
    await panel.getByLabel("Reason for change").fill("Passenger requested station");
    await panel.getByRole("button", {name:"Save changes"}).click();
    await panel.getByText("City station", {exact:true}).waitFor();
    await panel.getByRole("button", {name:"Reschedule"}).click();
    await panel.getByLabel("Pickup time").fill("11:30");
    await panel.getByLabel("Reason for change").fill("Later flight");
    await panel.getByRole("button", {name:"Save changes"}).click();
    await panel.getByText("11:30 IST", {exact:true}).waitFor();
    await page.setViewportSize({width:390,height:844});
    assert.equal(await panel.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await panel.getByRole("button", {name:"Cancel booking"}).click();
    await panel.getByLabel("Reason for cancellation").fill("Passenger cancelled");
    await panel.getByRole("button", {name:"Confirm cancellation"}).click();
    await panel.getByText("Cancelled", {exact:true}).waitFor();
    await panel.getByRole("button", {name:"Close booking details"}).click();
    await panel.waitFor({state:"hidden"});
    await page.getByRole("navigation", {name:"Booking queues"}).getByRole("link", {name:"Cancelled"}).click();
    await table.getByRole("link", {name:"View booking " + id}).waitFor();
    assert.equal(await table.locator("tbody tr").count(),1);
    await filterButton.click();
    await filterPanel.getByLabel("Vehicle", {exact:true}).selectOption("SUV");
    await filterPanel.getByRole("button", {name:"Apply filters"}).click();
    await page.getByText("No matching bookings").waitFor();
    assert.equal(await page.getByText("Clear filters").count(), 0);
    assert.equal(await page.getByRole("navigation", {name:"Breadcrumb"}).count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    const card = page.getByRole("region", {name:"Bookings (0)",exact:true});
    const viewportInset = await page.locator("main").evaluate(el => parseFloat(getComputedStyle(el).paddingBottom));
    const box = await card.boundingBox();
    assert(Math.abs(box.y + box.height - (844 - viewportInset)) < 2, "Empty queue fills the booking workspace");
    await filterButton.click();
    assert.equal(await filterPanel.getByLabel("Vehicle", {exact:true}).inputValue(), "SUV");
    assert.equal(await filterPanel.getByLabel("Queue", {exact:true}).inputValue(), "Cancelled");
    await filterPanel.getByLabel("Vehicle", {exact:true}).selectOption("");
    await filterPanel.getByRole("button", {name:"Apply filters"}).click();
    await table.getByRole("link", {name:"View booking " + id}).waitFor();
    await page.goto(url + "&selected=" + id);
    await panel.getByRole("link", {name:"View full history"}).click();
    await page.waitForURL(u => u.pathname.endsWith("/" + id) && u.hash === "#booking-history");
    assert.equal(db.prepare("SELECT status FROM bookings WHERE id=?").get(id).status, "Cancelled");
  } finally {
    if (db.isTransaction) db.exec("ROLLBACK");
    db.prepare("DELETE FROM notification_outbox WHERE booking_id LIKE 'DRAWER-%'").run();
    db.prepare("DELETE FROM booking_events WHERE booking_id LIKE 'DRAWER-%'").run();
    db.prepare("DELETE FROM bookings WHERE id LIKE 'DRAWER-%'").run();
    db.close();
  }
}

async function checkDispatchWorkspace(page, origin, dbFile) {
  const db = new DatabaseSync(dbFile);
  const id = "BOARD-QA-RIDE";
  try {
    db.prepare(`INSERT INTO bookings(id,idempotency_key,trip_type,airport,pickup,drop_location,date,time,name,phone,email,
      vehicle,fare,status,driver_name,driver_phone,vehicle_registration,created_at)
      VALUES(?,?,'Airport Drop','BLR','City','Terminal 1','2099-01-13','10:00','Board fixture','','','SUV',1100,
      'Assigned','Board driver','+12025550199','KA-QA-13',?)`).run(id,randomUUID(),new Date().toISOString());
    await page.setViewportSize({width:1366,height:820});
    await page.goto(origin + "/admin/dispatch");
    await page.getByRole("heading",{name:"Dispatch Operations",exact:true}).waitFor();
    const overview = page.getByRole("button",{name:"Quick overview"});
    const metric = page.getByRole("link",{name:/^Available Drivers/});
    assert.equal(await metric.count(),0);
    await overview.click();
    await metric.waitFor();
    await overview.click();
    const trigger = page.getByRole("button",{name:"Advanced filters"});
    await trigger.click();
    const panel = page.getByRole("dialog",{name:"Advanced filters"});
    await panel.getByLabel("Search bookings").fill(id);
    await panel.getByLabel("Vehicle",{exact:true}).selectOption("SUV");
    await panel.getByRole("button",{name:"Apply filters"}).click();
    await page.waitForURL(url => url.searchParams.get("q") === id && url.searchParams.get("vehicle") === "SUV");
    await page.getByRole("table",{name:"Dispatch transfers"}).getByRole("link",{name:id,exact:true}).waitFor();
    assert.equal(await page.locator("main tbody tr").count(),1);
    const upcomingBox = await page.getByRole("region",{name:"Upcoming Assignments",exact:true}).boundingBox();
    const tripsBox = await page.getByRole("region",{name:"Active Trips",exact:true}).boundingBox();
    assert.equal(upcomingBox.y,tripsBox.y);
    assert.equal(upcomingBox.height,tripsBox.height);
    const toolbar = page.locator("main header").filter({has: overview});
    await toolbar.getByRole("link",{name:"All transfers",exact:true}).click();
    await page.getByRole("region",{name:"All transfers",exact:true}).waitFor();
    await toolbar.getByRole("link",{name:"Dispatch overview",exact:true}).click();
    await page.getByRole("region",{name:"Upcoming Assignments",exact:true}).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("q"),id);
    await page.getByRole("link",{name:"Cancel Assignment",exact:true}).click();
    await page.getByRole("link",{name:"Open transfer " + id}).click();
    assert.equal(await page.getByLabel("Booking action").inputValue(),"release");
    await page.getByLabel("Reason",{exact:true}).fill("Dispatch board test release");
    const workspace = page.getByRole("region",{name:"Transfer workspace"});
    for (const viewport of [{width:390,height:844},{width:320,height:560},{width:1024,height:768},{width:1366,height:820}]) {
      await page.setViewportSize(viewport);
      for (const name of ["Driver WhatsApp","History","Transfer details"]) {
        await workspace.getByRole("button",{name,exact:true}).click();
        await workspace.getByRole("region",{name,exact:true}).waitFor();
        const box = await workspace.boundingBox();
        assert(box.y + box.height <= viewport.height + 1);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1));
      }
    }
    assert.equal(await page.getByLabel("Reason",{exact:true}).inputValue(),"Dispatch board test release");
    await page.getByRole("button",{name:"Review change"}).click();
    await page.getByRole("button",{name:"Confirm release"}).click();
    await page.getByText("Saved successfully.",{exact:true}).waitFor();
    assert.equal(db.prepare("SELECT status FROM bookings WHERE id=?").get(id).status,"Confirmed");
    await page.getByRole("link",{name:"Back to dispatch"}).click();
    await page.getByText("No matching records.").waitFor();
    assert.equal(new URL(page.url()).searchParams.get("q"),id);
    await page.getByRole("link",{name:"Dispatch overview"}).click();
    await page.getByRole("region",{name:"Recent Activity"}).getByText("Assignment released").waitFor();
  } finally {
    db.prepare("DELETE FROM notification_outbox WHERE booking_id=?").run(id);
    db.prepare("DELETE FROM booking_events WHERE booking_id=?").run(id);
    db.prepare("DELETE FROM audit_changes WHERE event_id IN (SELECT id FROM audit_events WHERE target=?)").run(id);
    db.prepare("DELETE FROM audit_events WHERE target=?").run(id);
    db.prepare("DELETE FROM bookings WHERE id=?").run(id);
    db.close();
  }
}
