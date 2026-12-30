(() => {
  const data = JSON.parse(document.querySelector("[data-tralbum]")?.dataset.tralbum || "null");
  if (!data?.trackinfo) return;

  const detected = new Map(); // track id -> URL seen on the network
  let pending = null;         // the button press we're waiting on

  const idFromUrl = (url) => url.match(/\/mp3-[^/]+\/(\d+)/)?.[1];

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== "audio") return;
    const id = idFromUrl(msg.url);
    if (!id) return;
    detected.set(id, msg.url);
    if (pending?.id === id) finish(msg.url);
  });

  function finish(url) {
    const { track, button, save, timer } = pending;
    pending = null;
    clearTimeout(timer);
    button.classList.remove("bcpd-busy");

    // Stop the Bandcamp player so it doesn't overlap the new tab.
    setTimeout(() => document.querySelector(".inline_player .playbutton.playing")?.click(), 1000);

    if (save) {
      const name = `${data.artist} - ${track.title}`.replace(/[\\/:*?"<>|\x00-\x1f~]/g, "_").replace(/^\.+/, "");
      chrome.runtime.sendMessage({ type: "save", url, filename: `${name}.mp3` });
    } else {
      chrome.runtime.sendMessage({ type: "open", url });
    }
  }

  function makeButton(track, playControl) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bcpd-button";
    button.textContent = "▶↓";

    if (!track.file) {
      button.disabled = true;
      button.title = "Bandcamp doesn't offer streaming for this track";
      return button;
    }
    button.title = "Play and open the audio file (Shift+click to save it)";

    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (pending) {
        clearTimeout(pending.timer);
        pending.button.classList.remove("bcpd-busy");
      }
      const id = String(track.track_id ?? track.id);
      pending = { id, track, button, save: event.shiftKey };
      button.classList.add("bcpd-busy");

      // Already seen on the network: no new request will happen, use it.
      if (detected.has(id)) return finish(detected.get(id));

      // If no request shows up (audio already loaded before we were listening),
      // fall back to the stream address listed in the page's own data.
      pending.timer = setTimeout(() => finish(Object.values(track.file)[0]), 4000);
      playControl?.click();
    });
    return button;
  }

  const rows = document.querySelectorAll("#track_table tr.track_row_view");
  rows.forEach((row) => {
    const num = Number(row.getAttribute("rel")?.match(/tracknum=(\d+)/)?.[1]);
    const track = data.trackinfo.find((t) => t.track_num === num);
    const playCell = row.querySelector(".play-col");
    if (!track || !playCell) return;
    const cell = document.createElement("td");
    cell.className = "bcpd-cell";
    cell.append(makeButton(track, playCell.querySelector(".play_status")));
    playCell.after(cell);
  });

  // Single-track pages have no track list, only the big player.
  if (!rows.length && data.trackinfo.length === 1) {
    const play = document.querySelector(".inline_player .playbutton");
    const player = document.querySelector(".inline_player");
    if (player) player.before(makeButton(data.trackinfo[0], play));
  }
})();
