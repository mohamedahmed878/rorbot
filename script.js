    const state = {
      carX: 0,
      wheelDeg: 0,
      barrierDeg: 0,     // 0 = closed, -82 = open
      doorOpen: 0,       // 0 = closed, 1 = open
      lightsOn: true,
      mode: null,        // 'enter' | 'exit' | null
      phase: 0,
      blocked: null,     // 'gate' | 'door' when the car was stopped by a closed obstacle
      blockedAt: 0,
      t1: 80,
      t2: 520,
      lastTime: performance.now()
    };

    const el = {
      traffic1: document.getElementById("trafficCar1"),
      traffic2: document.getElementById("trafficCar2"),
      heroCar: document.getElementById("heroCar"),
      wheelBack: document.getElementById("heroWheelBack"),
      wheelFront: document.getElementById("heroWheelFront"),
      barrierArm: document.getElementById("barrierArm"),
      doorPanel: document.getElementById("doorPanel"),
      slats: [document.getElementById("slat1"), document.getElementById("slat2"), document.getElementById("slat3")],
      sigGreen: document.getElementById("sigGreen"),
      sigRed: document.getElementById("sigRed"),
      garageLightBar: document.getElementById("garageLightBar"),
      garageLightBeam: document.getElementById("garageLightBeam"),
      headBeam: document.getElementById("headBeam"),
      headLamp: document.getElementById("headLamp"),
      tailLamp: document.getElementById("tailLamp"),
      statusBadge: document.getElementById("statusBadge")
    };

    let lastStatusText = "";

    const prev = {
      carX: null,
      wheelDeg: null,
      barrierDeg: null,
      doorOpen: null,
      gateUp: null,
      garageLightOn: null,
      glowStr: null,
      activeLights: null
    };

    function render() {
      state.carX = Math.max(0, Math.min(585, state.carX));

      const carXStr = state.carX.toFixed(1);
      if (carXStr !== prev.carX) {
        el.heroCar.setAttribute("transform", `translate(${carXStr}, 0)`);
        prev.carX = carXStr;
      }

      const wheelStr = state.wheelDeg.toFixed(1);
      if (wheelStr !== prev.wheelDeg) {
        el.wheelBack.setAttribute("transform", `rotate(${wheelStr} 96 220)`);
        el.wheelFront.setAttribute("transform", `rotate(${wheelStr} 198 220)`);
        prev.wheelDeg = wheelStr;
      }

      const barStr = state.barrierDeg.toFixed(1);
      if (barStr !== prev.barrierDeg) {
        el.barrierArm.setAttribute("transform", `rotate(${barStr} 516 186.5)`);
        prev.barrierDeg = barStr;
      }

      const doorStr = state.doorOpen.toFixed(3);
      if (doorStr !== prev.doorOpen) {
        const open = Math.max(0, Math.min(1, state.doorOpen));
        const h = 116 * (1 - open);
        el.doorPanel.setAttribute("height", h.toFixed(2));
        el.doorPanel.setAttribute("opacity", h < 1 ? "0" : "1");
        [147, 176, 205].forEach((baseY, i) => {
          const y = baseY - open * 116;
          const line = el.slats[i];
          line.setAttribute("y1", y.toFixed(2));
          line.setAttribute("y2", y.toFixed(2));
          line.setAttribute("opacity", y > 121 ? "1" : "0");
        });
        prev.doorOpen = doorStr;
      }

      const gateUp = state.barrierDeg <= -45;
      if (gateUp !== prev.gateUp) {
        el.sigGreen.setAttribute("fill", gateUp ? "#22c55e" : "#1e293b");
        el.sigRed.setAttribute("fill", gateUp ? "#451a1a" : "#ef4444");
        prev.gateUp = gateUp;
      }

      const garageLightOn = state.doorOpen > 0.05;
      const glowStr = (Math.max(0, Math.min(1, state.doorOpen)) * 0.24).toFixed(3);
      if (garageLightOn !== prev.garageLightOn) {
        el.garageLightBar.setAttribute("fill", garageLightOn ? "#fef9c3" : "#334155");
        el.garageLightBar.setAttribute("opacity", garageLightOn ? "1" : "0.5");
        prev.garageLightOn = garageLightOn;
      }
      if (glowStr !== prev.glowStr) {
        el.garageLightBeam.setAttribute("opacity", glowStr);
        prev.glowStr = glowStr;
      }

      const insideGarage = state.carX >= 490;
      const enclosedInside = state.carX >= 520 && state.doorOpen <= 0.02;
      const activeLights = state.lightsOn && !insideGarage;
      if (activeLights !== prev.activeLights) {
        el.headBeam.setAttribute("opacity", activeLights ? "1" : "0");
        el.headLamp.setAttribute("fill", activeLights ? "#fef08a" : "#475569");
        el.tailLamp.setAttribute("fill", activeLights ? "#f87171" : "#451a1a");
        prev.activeLights = activeLights;
      }

      const showBlocked = state.blocked && performance.now() - state.blockedAt < 1800;
      const nextStatus = showBlocked
        ? `Blocked: open the ${state.blocked} first`
        : state.mode === "enter"
        ? "Status: Driving & Parking Inside..."
        : state.mode === "exit"
        ? "Status: Opening Garage & Exiting..."
        : enclosedInside
        ? "Status: Parked & Hidden Inside"
        : insideGarage
        ? "Status: Parked Inside (Lights Off)"
        : "Status: On Road";

      if (nextStatus !== lastStatusText) {
        el.statusBadge.textContent = nextStatus;
        lastStatusText = nextStatus;
      }
    }

    // ===== Collision rules for manual driving =====
    // A "zone" is the range of carX where the car overlaps the gate arm / garage door.
    // The car may enter a zone (from either side) only if that obstacle is open.
    const gateIsOpen = () => state.barrierDeg <= -70;
    const doorIsOpen = () => state.doorOpen >= 0.7;

    const zones = [
      { name: "gate", start: 176, end: 472, isOpen: gateIsOpen },  // front bumper reaches the arm at x=414
      { name: "door", start: 360, end: 565, isOpen: doorIsOpen }   // front bumper reaches the garage wall at x=598
    ];

    function moveWheels(dx) {
      const from = state.carX;
      let to = Math.max(0, Math.min(585, from + dx));

      for (const z of zones) {
        if (z.isOpen()) continue;
        if (dx > 0 && from <= z.start && to > z.start) { to = z.start; state.blocked = z.name; }  // driving in
        if (dx < 0 && from >= z.end   && to < z.end)   { to = z.end;   state.blocked = z.name; }  // reversing out
      }

      state.carX = to;
      state.wheelDeg = (state.wheelDeg + (to - from) * 2.7) % 360;
      if (state.blocked) state.blockedAt = performance.now();
    }

    function stepCar(dx) {
      state.mode = null;
      state.blocked = null;
      moveWheels(dx);
      if (state.carX < 490) state.lightsOn = true;
      render();
    }

    function setBarrier(open) {
      state.mode = null;
      state.barrierDeg = open ? -82 : 0;
      render();
    }

    function setDoor(open) {
      state.mode = null;
      state.doorOpen = open ? 1 : 0;
      render();
    }

    function toggleLights() {
      state.lightsOn = !state.lightsOn;
      render();
    }

    function stopSim() {
      state.mode = null;
      render();
    }

    function startSim(mode) {
      if (mode === "enter" && state.carX < 490) state.lightsOn = true;
      state.phase = 0;
      state.mode = mode;
    }

    function resetAll() {
      state.mode = null;
      state.carX = 0;
      state.wheelDeg = 0;
      state.barrierDeg = 0;
      state.doorOpen = 0;
      state.lightsOn = true;
      state.t1 = 80;
      state.t2 = 520;
      state.blocked = null;
      render();
    }

    // Smooth movement helper: moves value toward target by at most step (never overshoots)
    function approach(value, target, step) {
      return value < target ? Math.min(target, value + step) : Math.max(target, value - step);
    }

    const DOOR_SPEED = 0.9;     // full open/close in ~1.1 s
    const GATE_SPEED = 90;      // degrees per second
    const CAR_SPEED = 220;      // pixels per second

    // Explicit phases: each phase finishes completely before the next one starts.
    // (The old if/else chain re-opened the door while it was closing -> door "hang".)
    function updateSim(dt) {
      if (!state.mode) return;
      const next = () => { state.phase++; };

      if (state.mode === "enter") {
        switch (state.phase) {
          case 0: // open gate
            state.barrierDeg = approach(state.barrierDeg, -82, GATE_SPEED * dt);
            if (state.barrierDeg <= -82) next(); break;
          case 1: // open garage door
            state.doorOpen = approach(state.doorOpen, 1, DOOR_SPEED * dt);
            if (state.doorOpen >= 1) next(); break;
          case 2: // drive in
            moveWheels(CAR_SPEED * dt);
            if (state.carX >= 490) state.lightsOn = false;
            if (state.carX >= 565) next(); break;
          case 3: // close garage door
            state.doorOpen = approach(state.doorOpen, 0, DOOR_SPEED * dt);
            if (state.doorOpen <= 0) next(); break;
          case 4: // close gate
            state.barrierDeg = approach(state.barrierDeg, 0, GATE_SPEED * dt);
            if (state.barrierDeg >= 0) { state.mode = null; } break;
        }
      } else if (state.mode === "exit") {
        switch (state.phase) {
          case 0: // open garage door
            state.doorOpen = approach(state.doorOpen, 1, DOOR_SPEED * dt);
            if (state.doorOpen >= 1) next(); break;
          case 1: // open gate (signal turns green)
            state.barrierDeg = approach(state.barrierDeg, -82, GATE_SPEED * dt);
            if (state.barrierDeg <= -82) next(); break;
          case 2: // drive out, headlights on
            state.lightsOn = true;
            moveWheels(-CAR_SPEED * dt);
            if (state.carX <= 0) next(); break;
          case 3: // close garage door
            state.doorOpen = approach(state.doorOpen, 0, DOOR_SPEED * dt);
            if (state.doorOpen <= 0) next(); break;
          case 4: // close gate (signal turns red)
            state.barrierDeg = approach(state.barrierDeg, 0, GATE_SPEED * dt);
            if (state.barrierDeg >= 0) next(); break;
          case 5: // everything closed -> car lights off
            state.lightsOn = false;
            state.mode = null; break;
        }
      }
    }

    // Single unified animation loop
    function tick(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - state.lastTime) / 1000));
      state.lastTime = now;
      try {
        state.t1 += 110 * dt;
        if (state.t1 > 940) state.t1 = -220;
        state.t2 -= 120 * dt;
        if (state.t2 < -220) state.t2 = 940;
        el.traffic1.setAttribute("transform", `translate(${state.t1.toFixed(1)}, 0)`);
        el.traffic2.setAttribute("transform", `translate(${state.t2.toFixed(1)}, 0)`);

        updateSim(dt);
        render();
      } catch (err) {
        console.error(err);
      } finally {
        requestAnimationFrame(tick);   // loop can never die
      }
    }

    render();
    requestAnimationFrame(tick);
