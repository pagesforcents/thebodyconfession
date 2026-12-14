
const SUPABASE_URL = "https://bmnnnrscahhsqsmjgobs.supabase.co";
const SUPABASE_KEY = "sb_publishable_R3M9XIqXGl8X19iDznC1vQ_z2LRHyu5";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const RECENT_KEY = "theBodyRecentConfessions";
const MESSAGE_LIMIT = 320;

// =================================
// RECENT CONFESSIONS
// =================================

function getRecentIds() {
    try {
        return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
    } catch {
        return [];
    }
}

function saveRecentId(id) {
    const ids = getRecentIds();
    ids.unshift(id);

    localStorage.setItem(
        RECENT_KEY,
        JSON.stringify([...new Set(ids)].slice(0, 10))
    );
}

// =================================
// DATE AND TIME — PHILIPPINE TIME
// =================================

function formatConfessionDate(dateValue) {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });
}

// =================================
// SONG DATA
// Supports old and new entries
// =================================

function getSongData(confession) {
    if (
        confession.song_title ||
        confession.song_artist ||
        confession.song_artwork_url
    ) {
        return {
            trackName: confession.song_title || "",
            artistName: confession.song_artist || "",
            collectionName: confession.song_album || "",
            artworkUrl100: confession.song_artwork_url || "",
            previewUrl: confession.song_preview_url || ""
        };
    }

    if (!confession.song) return null;

    if (typeof confession.song === "object") {
        return confession.song;
    }

    try {
        const parsed = JSON.parse(confession.song);

        if (parsed && typeof parsed === "object") {
            return parsed;
        }
    } catch (_) {
        // Older confessions may contain plain text.
    }

    return {
        trackName: String(confession.song),
        artistName: "",
        legacy: true
    };
}

// =================================
// SONG PREVIEW PLAYER
// =================================

let activePreview = null;
let previewStopTimer = null;
let activePreviewButton = null;

function stopActivePreview() {
    if (previewStopTimer) {
        clearTimeout(previewStopTimer);
    }

    previewStopTimer = null;

    if (activePreview) {
        activePreview.pause();
        activePreview.currentTime = 0;
    }

    if (activePreviewButton) {
        activePreviewButton.textContent = "▶";
        activePreviewButton.setAttribute("aria-label", "Play song preview");
        activePreviewButton.setAttribute("aria-pressed", "false");
    }

    activePreview = null;
    activePreviewButton = null;
}

function playSongPreview(url, button) {
    if (activePreview && activePreviewButton === button) {
        stopActivePreview();
        return;
    }

    stopActivePreview();

    const audio = new Audio(url);

    activePreview = audio;
    activePreviewButton = button;

    button.textContent = "Ⅱ";
    button.setAttribute("aria-label", "Pause song preview");
    button.setAttribute("aria-pressed", "true");

    audio.addEventListener("ended", stopActivePreview, { once: true });

    audio.addEventListener("error", () => {
        stopActivePreview();
    }, { once: true });

    previewStopTimer = setTimeout(stopActivePreview, 15000);

    audio.play().catch(() => {
        stopActivePreview();
    });
}

// =================================
// CONFESSION SONG DISPLAY
// =================================

function createConfessionSong(songData) {
    if (!songData) return null;

    const song = document.createElement("div");
    song.className = "confession-song";

    const artwork = songData.artworkUrl100 || songData.artworkUrl;

    if (artwork) {
        const artworkWrapper = document.createElement("div");
        artworkWrapper.className = "confession-song-artwork";

        const image = document.createElement("img");

        image.className = "confession-song-cover";
        image.src = artwork.replace("100x100bb", "300x300bb");
        image.alt = "Album artwork";
        image.loading = "lazy";

        artworkWrapper.appendChild(image);

        if (songData.previewUrl) {
            const playButton = document.createElement("button");

            playButton.type = "button";
            playButton.className = "album-play-button";
            playButton.textContent = "▶";
            playButton.setAttribute("aria-label", "Play song preview");
            playButton.setAttribute("aria-pressed", "false");

            playButton.addEventListener("click", event => {
                event.stopPropagation();
                playSongPreview(songData.previewUrl, playButton);
            });

            artworkWrapper.appendChild(playButton);
        }

        song.appendChild(artworkWrapper);
    }

    const details = document.createElement("div");
    details.className = "song-details";

    const title = document.createElement("strong");
    title.textContent =
        songData.trackName ||
        songData.title ||
        "Unknown song";

    details.appendChild(title);

    const artistText = [
        songData.artistName,
        songData.collectionName
    ].filter(Boolean).join(" · ");

    if (artistText) {
        const artist = document.createElement("span");
        artist.textContent = artistText;
        details.appendChild(artist);
    }

    song.appendChild(details);

    return song;
}

// =================================
// CONFESSION CARD
// =================================

function createConfessionCard(confession) {
    const card = document.createElement("article");
    card.className = "confession-card";

    // Recipient
    const recipient = document.createElement("p");
    recipient.className = "confession-recipient";

    const recipientLabel = document.createElement("strong");
    recipientLabel.textContent = "to : ";

    recipient.appendChild(recipientLabel);
    recipient.appendChild(
        document.createTextNode(confession.recipient || "someone")
    );

    card.appendChild(recipient);

    // Message label
    const messageLabel = document.createElement("p");
    messageLabel.className = "confession-message-label";
    messageLabel.textContent = "message :";

    card.appendChild(messageLabel);

    // Message preview
    const fullMessage = confession.message || "";

    const message = document.createElement("p");
    message.className = "confession-message";

    if (fullMessage.length > MESSAGE_LIMIT) {
        message.textContent =
            fullMessage.slice(0, MESSAGE_LIMIT).trimEnd() + "...";

        card.appendChild(message);

        const openLink = document.createElement("a");

        openLink.className = "confession-open-link";
        openLink.href = `confession.html?id=${encodeURIComponent(confession.id)}`;
        openLink.textContent = "read full confession";

        card.appendChild(openLink);

    } else {
        message.textContent = fullMessage;
        card.appendChild(message);
    }

    // Song
    const songData = getSongData(confession);
    const song = createConfessionSong(songData);

    if (song) {
        card.appendChild(song);
    }

    // Date and time
    const date = document.createElement("small");

    date.className = "confession-date";
    date.textContent = formatConfessionDate(confession.created_at);

    card.appendChild(date);

    return card;
}

// =================================
// FULL CONFESSION PAGE
// =================================

async function loadFullConfession() {
    const container = document.getElementById("confessionDetail");

    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const confessionId = params.get("id");

    if (!confessionId) {
        container.textContent = "confession not found.";
        return;
    }

    container.textContent = "loading confession...";

    const { data, error } = await db
        .from("confessions")
        .select("*")
        .eq("id", confessionId)
        .maybeSingle();

    if (error) {
        console.error("confession loading error:", error);
        container.textContent = "unable to load this confession.";
        return;
    }

    if (!data) {
        container.textContent = "this confession could not be found.";
        return;
    }

    container.innerHTML = "";

    const card = document.createElement("article");
    card.className = "confession-detail-card";

    // Recipient
    const recipient = document.createElement("p");
    recipient.className = "confession-recipient";

    const recipientLabel = document.createElement("strong");
    recipientLabel.textContent = "to : ";

    recipient.appendChild(recipientLabel);
    recipient.appendChild(
        document.createTextNode(data.recipient || "someone")
    );

    card.appendChild(recipient);

    // Message label
    const messageLabel = document.createElement("p");
    messageLabel.className = "confession-message-label";
    messageLabel.textContent = "message :";

    card.appendChild(messageLabel);

    // Full message
    const message = document.createElement("p");
    message.className = "confession-detail-message";
    message.textContent = data.message || "";

    card.appendChild(message);

    // Song
    const songData = getSongData(data);
    const song = createConfessionSong(songData);

    if (song) {
        card.appendChild(song);
    }

    // Date and time
    const date = document.createElement("small");
    date.className = "confession-date";
    date.textContent = formatConfessionDate(data.created_at);

    card.appendChild(date);

    container.appendChild(card);
}


// =================================
// SONG SEARCH — iTUNES API
// JSONP + COUNTRY FALLBACK
// =================================

const songInput = document.getElementById("songSearch");
const albumCover = document.getElementById("albumCover");
const songResults = document.getElementById("songResults");

let selectedSong = document.getElementById("selectedSong");
let selectedSongData = null;

if (songInput && songResults) {

    if (!selectedSong) {
        selectedSong = document.createElement("input");
        selectedSong.type = "hidden";
        selectedSong.id = "selectedSong";
        songInput.parentElement.appendChild(selectedSong);
    }

    if (albumCover) {
        albumCover.style.visibility = "hidden";
        albumCover.removeAttribute("src");
    }

    let searchTimer;
    let currentSearch = null;
    let searchNumber = 0;

    // Search using JSONP to avoid browser cross-origin fetch issues.
    function searchItunes(query, country) {
        return new Promise((resolve, reject) => {
            const callbackName = "itunesSearchCallback" + (++searchNumber);
            const script = document.createElement("script");
            let finished = false;

            const cleanup = () => {
                if (finished) return;
                finished = true;

                clearTimeout(timeout);
                script.remove();

                try {
                    delete window[callbackName];
                } catch (_) {
                    window[callbackName] = undefined;
                }

                if (currentSearch && currentSearch.cleanup === cleanup) {
                    currentSearch.cleanup = null;
                }
            };

            const timeout = setTimeout(() => {
                cleanup();
                reject(new Error("iTunes search timed out."));
            }, 12000);

            window[callbackName] = data => {
                cleanup();
                resolve(data);
            };

            script.onerror = () => {
                cleanup();
                reject(new Error("Unable to reach iTunes."));
            };

            const params = new URLSearchParams({
                term: query,
                media: "music",
                entity: "song",
                limit: "25",
                callback: callbackName
            });

            if (country) {
                params.set("country", country);
            }

            script.src =
                "https://itunes.apple.com/search?" + params.toString();

            if (currentSearch) {
                currentSearch.cleanup = cleanup;
            }

            document.body.appendChild(script);
        });
    }

    async function searchSongs(query) {
        if (currentSearch && currentSearch.cleanup) {
            currentSearch.cleanup();
        }

        const searchId = ++searchNumber;
        currentSearch = {
            id: searchId,
            cleanup: null
        };

        songResults.innerHTML =
            "<p class='song-status'>searching...</p>";

        try {
            let data = null;
            let lastError = null;

            // Try the Philippine catalog, then US, then the default catalog.
            const countries = ["ph", "us", null];

            for (const country of countries) {
                if (!currentSearch || currentSearch.id !== searchId) {
                    return;
                }

                try {
                    data = await searchItunes(query, country);

                    if (data && data.results && data.results.length > 0) {
                        break;
                    }
                } catch (error) {
                    lastError = error;
                }
            }

            if (!currentSearch || currentSearch.id !== searchId) {
                return;
            }

            songResults.innerHTML = "";

            if (!data || !data.results || data.results.length === 0) {
                if (lastError && !data) {
                    throw lastError;
                }

                songResults.innerHTML =
                    "<p class='song-status'>no songs found. try another search.</p>";

                return;
            }

            // Remove duplicate tracks.
            const uniqueSongs = [];
            const seenSongs = new Set();

            data.results.forEach(song => {
                const key = (
                    (song.trackName || "") + "|" +
                    (song.artistName || "")
                ).toLowerCase();

                if (!seenSongs.has(key)) {
                    seenSongs.add(key);
                    uniqueSongs.push(song);
                }
            });

            uniqueSongs.forEach(song => {
                const result = document.createElement("button");

                result.type = "button";
                result.className = "song-result";

                const image = document.createElement("img");

                image.src = song.artworkUrl100 || "";
                image.alt = "";
                image.className = "song-result-cover";

                const details = document.createElement("span");
                details.className = "song-result-details";

                const title = document.createElement("strong");
                title.textContent = song.trackName || "Untitled";

                const artist = document.createElement("small");

                artist.textContent =
                    (song.artistName || "Unknown artist") +
                    " · " +
                    (song.collectionName || "Single");

                details.append(title, artist);
                result.append(image, details);

                result.addEventListener("click", () => {
                    selectedSongData = {
                        trackName: song.trackName || "",
                        artistName: song.artistName || "",
                        collectionName: song.collectionName || "",
                        artworkUrl100: song.artworkUrl100 || "",
                        previewUrl: song.previewUrl || "",
                        trackViewUrl: song.trackViewUrl || ""
                    };

                    selectedSong.value = JSON.stringify(selectedSongData);

                    songInput.value =
                        selectedSongData.trackName +
                        " — " +
                        selectedSongData.artistName;

                    if (albumCover && selectedSongData.artworkUrl100) {
                        albumCover.onload = () => {
                            albumCover.style.visibility = "visible";
                        };

                        albumCover.onerror = () => {
                            albumCover.style.visibility = "hidden";
                        };

                        albumCover.src =
                            selectedSongData.artworkUrl100.replace(
                                "100x100bb",
                                "300x300bb"
                            );

                        albumCover.style.visibility = "visible";
                    }

                    songResults.innerHTML = "";
                });

                songResults.appendChild(result);
            });

        } catch (error) {
            if (!currentSearch || currentSearch.id !== searchId) {
                return;
            }

            console.error("song search error:", error);

            songResults.innerHTML =
                "<p class='song-status'>unable to search songs. try again.</p>";
        }
    }

    songInput.addEventListener("input", () => {
        clearTimeout(searchTimer);

        if (currentSearch && currentSearch.cleanup) {
            currentSearch.cleanup();
        }

        currentSearch = null;

        selectedSong.value = "";
        selectedSongData = null;

        if (albumCover) {
            albumCover.style.visibility = "hidden";
            albumCover.removeAttribute("src");
        }

        songResults.innerHTML = "";

        const query = songInput.value.trim();

        if (query.length >= 2) {
            searchTimer = setTimeout(() => {
                searchSongs(query);
            }, 400);
        }
    });
}


// =================================
// SUBMIT CONFESSION
// =================================

const confessionForm = document.getElementById("confessionForm");

if (confessionForm) {

    confessionForm.addEventListener("submit", async event => {
        event.preventDefault();

        const recipientInput = document.getElementById("recipient");
        const confessionInput = document.getElementById("confession");

        const recipient = recipientInput
            ? recipientInput.value.trim()
            : "";

        const message = confessionInput
            ? confessionInput.value.trim()
            : "";

        if (!recipient) {
            alert("write who the confession is for.");
            return;
        }

        if (!message) {
            alert("write your confession first.");
            return;
        }

        const song = selectedSongData;

        const submitButton = confessionForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "submitting...";
        }

        try {
            const confessionData = {
                recipient: recipient,
                message: message,
                song: song
                    ? song.trackName + " — " + song.artistName
                    : null,
                song_title: song ? song.trackName : null,
                song_artist: song ? song.artistName : null,
                song_album: song ? song.collectionName : null,
                song_artwork_url: song ? song.artworkUrl100 : null,
                song_preview_url: song ? song.previewUrl : null
            };

            const { data, error } = await db
                .from("confessions")
                .insert([confessionData])
                .select()
                .single();

            if (error) {
                throw error;
            }

            saveRecentId(data.id);

            alert(
                "your confession has been sent. daddy franklin has heard you."
            );

            confessionForm.reset();

            selectedSongData = null;

            if (selectedSong) {
                selectedSong.value = "";
            }

            if (albumCover) {
                albumCover.style.visibility = "hidden";
                albumCover.removeAttribute("src");
            }

            if (songResults) {
                songResults.innerHTML = "";
            }

        } catch (error) {
            console.error("submission error:", error);

            if (error && error.code === "42703") {
                alert(
                    "the database needs the new columns first. run the SQL setup before submitting again."
                );
            } else {
                alert("something went wrong. please try again.");
            }

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "submit ♡";
            }
        }
    });
}

// =================================
// BROWSE CONFESSIONS
// LIVE RECIPIENT SEARCH
// =================================

let allConfessions = [];

function renderConfessions(feed, confessions, emptyMessage) {
    stopActivePreview();

    feed.innerHTML = "";

    if (!confessions.length) {
        feed.textContent = emptyMessage;
        return;
    }

    confessions.forEach(confession => {
        feed.appendChild(createConfessionCard(confession));
    });
}

async function loadConfessions() {
    const feed = document.getElementById("confessionFeed");

    if (!feed) return;

    feed.textContent = "loading confessions...";

    const { data, error } = await db
        .from("confessions")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        feed.textContent = "unable to load confessions.";
        return;
    }

    allConfessions = data || [];

    renderConfessions(
        feed,
        allConfessions,
        "no confessions yet."
    );

    const search = document.getElementById("recipientSearch");

    if (search) {
        search.addEventListener("input", () => {
            const query = search.value.trim().toLocaleLowerCase();

            const matches = allConfessions.filter(confession =>
                String(confession.recipient || "")
                    .toLocaleLowerCase()
                    .includes(query)
            );

            renderConfessions(
                feed,
                matches,
                query
                    ? "no confessions found for that recipient."
                    : "no confessions yet."
            );
        });
    }
}

// =================================
// YOUR RECENT CONFESSIONS
// =================================

async function loadRecentConfessions() {
    const container = document.getElementById("recentConfessions");

    if (!container) return;

    const ids = getRecentIds();

    if (!ids.length) {
        container.textContent =
            "you haven’t left a confession yet.";

        return;
    }

    container.textContent = "loading your confessions...";

    const { data, error } = await db
        .from("confessions")
        .select("*")
        .in("id", ids);

    if (error) {
        console.error(error);

        container.textContent =
            "unable to load your recent confessions.";

        return;
    }

    const sorted = ids
        .map(id => (data || []).find(item => item.id === id))
        .filter(Boolean);

    renderConfessions(
        container,
        sorted,
        "you haven’t left a confession yet."
    );
}

// =================================
// START
// =================================

loadConfessions();
loadRecentConfessions();
loadFullConfession();
