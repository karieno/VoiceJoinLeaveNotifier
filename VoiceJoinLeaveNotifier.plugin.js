/**
 * @name VoiceJoinLeaveNotifier
 * @author Claude/karieno
 * @version 1.1.0
 * @description Временно показывает всплывающие уведомления о том, кто зашёл или вышел из голосового канала. Умеет следить именно за тем войсом, где сидите вы, и ведёт журнал событий в настройках.
 * @source https://docs.betterdiscord.app
 */

module.exports = (() => {
    const config = {
        info: {
            name: "VoiceJoinLeaveNotifier",
            authors: [{ name: "ClaudeHelper" }],
            version: "1.1.0",
            description: "Временно показывает всплывающие уведомления о том, кто зашёл или вышел из голосового канала."
        },
        defaultSettings: {
            duration: 5000,        // сколько мс держать уведомление на экране
            position: "top-right", // top-right | top-left | bottom-right | bottom-left
            onlyMyChannel: true,   // показывать только для войса, в котором сижу я
            onlyCurrentGuild: true,// (если onlyMyChannel выключен) показывать только для текущего открытого сервера
            showJoin: true,
            showLeave: true,
            logEnabled: true,      // вести журнал событий
            logLimit: 200          // сколько последних записей хранить
        }
    };

    const css = `
    .vjln-container {
        position: fixed;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;
        max-width: 320px;
    }
    .vjln-container.top-right { top: 70px; right: 20px; align-items: flex-end; }
    .vjln-container.top-left { top: 70px; left: 20px; align-items: flex-start; }
    .vjln-container.bottom-right { bottom: 70px; right: 20px; align-items: flex-end; }
    .vjln-container.bottom-left { bottom: 70px; left: 20px; align-items: flex-start; }

    .vjln-toast {
        display: flex;
        align-items: center;
        gap: 10px;
        background: var(--background-floating, #18191c);
        color: var(--text-normal, #dcddde);
        border: 1px solid rgba(255,255,255,0.06);
        border-radius: 10px;
        padding: 8px 14px 8px 8px;
        box-shadow: 0 8px 16px rgba(0,0,0,.35), 0 2px 4px rgba(0,0,0,.25);
        font-size: 14px;
        opacity: 0;
        transform: translateY(-6px);
        animation: vjln-in .18s ease forwards, vjln-out .25s ease forwards var(--vjln-hold, 4.75s);
        max-width: 320px;
    }
    @keyframes vjln-in {
        to { opacity: 1; transform: translateY(0); }
    }
    @keyframes vjln-out {
        to { opacity: 0; transform: translateY(-6px); }
    }

    .vjln-icon-wrap {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        box-shadow: 0 0 0 2px var(--background-floating, #18191c);
    }
    .vjln-icon-wrap.join { background: linear-gradient(135deg, #3ba55d, #2f9e56); }
    .vjln-icon-wrap.leave { background: linear-gradient(135deg, #ed4245, #d83c3e); }

    .vjln-avatar {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        object-fit: cover;
    }

    .vjln-text {
        display: flex;
        flex-direction: column;
        line-height: 1.25;
        overflow: hidden;
    }
    .vjln-username {
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .vjln-sub {
        font-size: 12px;
        color: var(--text-muted, #96989d);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    /* ---------- Settings panel ---------- */
    .vjln-settings {
        display: flex;
        flex-direction: column;
        gap: 20px;
        color: var(--text-normal, #dcddde);
        font-size: 14px;
    }
    .vjln-section {
        background: var(--background-secondary, #2b2d31);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
    }
    .vjln-section-title {
        font-size: 12px;
        font-weight: 700;
        letter-spacing: .02em;
        text-transform: uppercase;
        color: var(--header-secondary, #b5bac1);
        margin: 0 0 2px 0;
    }
    .vjln-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
    }
    .vjln-row-labels {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }
    .vjln-row-label {
        font-weight: 500;
        color: var(--text-normal, #dcddde);
    }
    .vjln-row-desc {
        font-size: 12px;
        color: var(--text-muted, #96989d);
    }
    .vjln-row-disabled {
        opacity: .45;
        pointer-events: none;
    }

    /* Discord-style toggle switch */
    .vjln-switch {
        position: relative;
        display: inline-block;
        width: 40px;
        height: 24px;
        flex-shrink: 0;
        cursor: pointer;
    }
    .vjln-switch input {
        opacity: 0;
        width: 0;
        height: 0;
    }
    .vjln-switch-track {
        position: absolute;
        inset: 0;
        background: var(--background-tertiary, #1e1f22);
        border-radius: 999px;
        transition: background .15s ease;
    }
    .vjln-switch-thumb {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #ffffff;
        transition: transform .15s ease;
        box-shadow: 0 1px 2px rgba(0,0,0,.4);
    }
    .vjln-switch input:checked + .vjln-switch-track {
        background: #3ba55d;
    }
    .vjln-switch input:checked + .vjln-switch-track .vjln-switch-thumb {
        transform: translateX(16px);
    }

    .vjln-select, .vjln-number {
        background: var(--background-tertiary, #1e1f22);
        color: var(--text-normal, #dcddde);
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 6px;
        padding: 6px 10px;
        font-size: 13px;
        outline: none;
    }
    .vjln-select:focus, .vjln-number:focus {
        border-color: #5865f2;
    }
    .vjln-number { width: 90px; }

    .vjln-btn {
        background: var(--button-secondary-background, #4e5058);
        color: #fff;
        border: none;
        border-radius: 6px;
        padding: 7px 14px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: background .15s ease;
    }
    .vjln-btn:hover { background: #6d6f78; }
    .vjln-btn.vjln-btn-danger { background: #da373c; }
    .vjln-btn.vjln-btn-danger:hover { background: #a12d2f; }

    .vjln-log-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .vjln-log-count {
        font-size: 12px;
        color: var(--text-muted, #96989d);
    }
    .vjln-log-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 260px;
        overflow-y: auto;
        padding-right: 4px;
    }
    .vjln-log-empty {
        color: var(--text-muted, #96989d);
        font-size: 13px;
        text-align: center;
        padding: 20px 0;
    }
    .vjln-log-entry {
        display: flex;
        align-items: center;
        gap: 10px;
        background: var(--background-primary, #313338);
        border-radius: 6px;
        padding: 6px 10px;
    }
    .vjln-log-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
    }
    .vjln-log-dot.join { background: #3ba55d; }
    .vjln-log-dot.leave { background: #ed4245; }
    .vjln-log-avatar {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        flex-shrink: 0;
        object-fit: cover;
    }
    .vjln-log-text {
        flex: 1;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        font-size: 13px;
    }
    .vjln-log-text b { font-weight: 600; }
    .vjln-log-time {
        font-size: 11px;
        color: var(--text-muted, #96989d);
        flex-shrink: 0;
    }
    `;

    return class VoiceJoinLeaveNotifier {
        constructor() {
            this.settings = Object.assign({}, config.defaultSettings, BdApi.Data.load(config.info.name, "settings"));
            this.log = BdApi.Data.load(config.info.name, "log") || [];
            this.channelUsers = new Map(); // channelId -> Set(userId)
            this.myChannelId = null;       // войс, в котором сейчас сижу я
            this.container = null;
            this.logListEl = null;
            this.logCountEl = null;
            this.handleVoiceStateUpdates = this.handleVoiceStateUpdates.bind(this);
        }

        saveSettings() {
            BdApi.Data.save(config.info.name, "settings", this.settings);
        }

        saveLog() {
            BdApi.Data.save(config.info.name, "log", this.log);
        }

        // ---------------------------------------------------------------
        // Поиск модулей Discord
        // ---------------------------------------------------------------
        getModules() {
            const Webpack = BdApi.Webpack;
            this.VoiceStateStore = Webpack.getModule(m => m?.getVoiceStatesForChannel && m?.getAllVoiceStates);
            this.ChannelStore = Webpack.getModule(m => m?.getChannel && m?.hasChannel);
            this.UserStore = Webpack.getModule(m => m?.getCurrentUser && m?.getUser);
            this.GuildStore = Webpack.getModule(m => m?.getGuild && m?.getGuilds);
            this.SelectedGuildStore = Webpack.getModule(m => m?.getGuildId && m?.getLastSelectedGuildId);

            this.Dispatcher = this.findDispatcher(Webpack);

            if (this.Dispatcher) {
                this.unsubscribeFn = (typeof this.Dispatcher.unsubscribe === "function" && this.Dispatcher.unsubscribe.bind(this.Dispatcher))
                    || (typeof this.Dispatcher.off === "function" && this.Dispatcher.off.bind(this.Dispatcher))
                    || null;
            }
        }

        // Dispatcher иногда лежит не на верхнем уровне экспортов модуля, а как одно
        // из нескольких именованных полей (модуль экспортирует Dispatcher вместе с
        // другими утилитами). Поэтому ищем в несколько заходов: сначала быстрый путь
        // (верхний уровень), затем через searchExports (если BD его поддерживает),
        // и в крайнем случае — ручной перебор всех загруженных модулей на один
        // уровень вложенности.
        findDispatcher(Webpack) {
            const isDispatcher = (m) => !!m && typeof m.dispatch === "function" && typeof m.subscribe === "function";

            let mod = Webpack.getModule(isDispatcher);
            if (isDispatcher(mod)) return mod;

            try {
                mod = Webpack.getModule(isDispatcher, { searchExports: true });
                if (isDispatcher(mod)) return mod;
            } catch (e) {
                console.warn("[VoiceJoinLeaveNotifier] getModule с searchExports недоступен в этой версии BD", e);
            }

            try {
                const raw = typeof Webpack.getAllModules === "function" ? Webpack.getAllModules() : null;
                if (raw) {
                    const entries = Array.isArray(raw) ? raw : Object.values(raw);
                    for (const entry of entries) {
                        const exp = entry?.exports !== undefined ? entry.exports : entry;
                        if (!exp || typeof exp !== "object") continue;

                        if (isDispatcher(exp)) return exp;
                        if (isDispatcher(exp.default)) return exp.default;

                        for (const key in exp) {
                            try {
                                if (isDispatcher(exp[key])) return exp[key];
                            } catch (_) {
                                // некоторые свойства — «ленивые» геттеры, которые бросают
                                // исключение до полной инициализации модуля; пропускаем их.
                            }
                        }
                    }
                } else {
                    console.warn("[VoiceJoinLeaveNotifier] Webpack.getAllModules недоступен — ручной перебор пропущен.");
                }
            } catch (e) {
                console.warn("[VoiceJoinLeaveNotifier] Ручной поиск Dispatcher завершился ошибкой", e);
            }

            return null;
        }

        // ---------------------------------------------------------------
        // Состояние войсов
        // ---------------------------------------------------------------
        buildInitialState() {
            // Заполняем текущее состояние голосовых каналов, чтобы при старте не выдать
            // "все зашли" для тех, кто уже был в войсе. Заодно определяем, где сейчас
            // сижу я сам(а).
            try {
                const myId = this.UserStore?.getCurrentUser?.()?.id;
                const all = this.VoiceStateStore.getAllVoiceStates(); // { guildId: { userId: state, ... } }
                if (all) {
                    Object.values(all).forEach(guildStates => {
                        Object.values(guildStates).forEach(state => {
                            if (state?.channelId) {
                                if (!this.channelUsers.has(state.channelId)) this.channelUsers.set(state.channelId, new Set());
                                this.channelUsers.get(state.channelId).add(state.userId);
                                if (myId && state.userId === myId) {
                                    this.myChannelId = state.channelId;
                                }
                            }
                        });
                    });
                }
            } catch (e) {
                console.warn("[VoiceJoinLeaveNotifier] Не удалось прочитать начальное состояние войсов", e);
            }
        }

        ensureContainer() {
            if (this.container && document.body.contains(this.container)) return this.container;
            const el = document.createElement("div");
            el.className = `vjln-container ${this.settings.position}`;
            document.body.appendChild(el);
            this.container = el;
            return el;
        }

        removeContainer() {
            if (this.container && this.container.parentElement) {
                this.container.parentElement.removeChild(this.container);
            }
            this.container = null;
        }

        avatarUrlFor(user) {
            return user?.avatar
                ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=32`
                : `https://cdn.discordapp.com/embed/avatars/${(Number(user?.discriminator) || 0) % 5}.png`;
        }

        addLogEntry({ user, channelName, type }) {
            if (!this.settings.logEnabled) return;

            const entry = {
                time: Date.now(),
                userId: user?.id,
                username: user?.username || "Неизвестный пользователь",
                avatar: this.avatarUrlFor(user),
                channelName: channelName || "голосовой канал",
                type
            };

            this.log.unshift(entry);
            if (this.log.length > this.settings.logLimit) {
                this.log.length = this.settings.logLimit;
            }
            this.saveLog();
            this.renderLogList();
        }

        clearLog() {
            this.log = [];
            this.saveLog();
            this.renderLogList();
        }

        showToast({ user, channelName, type }) {
            if (type === "join" && !this.settings.showJoin) return;
            if (type === "leave" && !this.settings.showLeave) return;

            const container = this.ensureContainer();
            const toast = document.createElement("div");
            toast.className = "vjln-toast";
            toast.style.setProperty("--vjln-hold", `${Math.max(this.settings.duration - 250, 0)}ms`);

            const iconWrap = document.createElement("div");
            iconWrap.className = `vjln-icon-wrap ${type}`;

            const avatarImg = document.createElement("img");
            avatarImg.className = "vjln-avatar";
            avatarImg.src = this.avatarUrlFor(user);
            iconWrap.appendChild(avatarImg);

            const text = document.createElement("div");
            text.className = "vjln-text";

            const username = document.createElement("div");
            username.className = "vjln-username";
            username.textContent = user?.username || "Неизвестный пользователь";

            const sub = document.createElement("div");
            sub.className = "vjln-sub";
            sub.textContent = type === "join"
                ? `зашёл в «${channelName}»`
                : `вышел из «${channelName}»`;

            text.appendChild(username);
            text.appendChild(sub);

            toast.appendChild(iconWrap);
            toast.appendChild(text);
            container.appendChild(toast);

            setTimeout(() => {
                if (toast.parentElement) toast.parentElement.removeChild(toast);
                if (container.childElementCount === 0) this.removeContainer();
            }, this.settings.duration);
        }

        // ---------------------------------------------------------------
        // Обработка событий
        // ---------------------------------------------------------------
        handleVoiceStateUpdates(event) {
            try {
                const updates = event?.voiceStates;
                if (!Array.isArray(updates)) return;

                const myId = this.UserStore?.getCurrentUser?.()?.id;
                const currentGuildId = this.SelectedGuildStore?.getGuildId?.();

                // Первый проход: обновляем, где сейчас сижу я сам(а), чтобы фильтрация
                // "только мой войс" ниже уже использовала актуальное значение.
                if (myId) {
                    for (const state of updates) {
                        if (state.userId === myId) {
                            this.myChannelId = state.channelId || null;
                        }
                    }
                }

                for (const state of updates) {
                    const { userId, channelId, oldChannelId, guildId } = state;
                    if (!userId) continue;

                    // Фильтрация: либо только войс, где сижу я, либо (запасной вариант)
                    // только текущий открытый сервер.
                    if (this.settings.onlyMyChannel) {
                        if (!this.myChannelId) continue;
                        const touchesMyChannel = channelId === this.myChannelId || oldChannelId === this.myChannelId;
                        if (!touchesMyChannel) continue;
                    } else if (this.settings.onlyCurrentGuild && currentGuildId && guildId && guildId !== currentGuildId) {
                        continue;
                    }

                    const user = this.UserStore?.getUser?.(userId);
                    if (!user) continue;

                    // Пользователь покинул предыдущий канал
                    if (oldChannelId && oldChannelId !== channelId) {
                        const set = this.channelUsers.get(oldChannelId);
                        if (set && set.has(userId)) {
                            set.delete(userId);
                            if (!this.settings.onlyMyChannel || oldChannelId === this.myChannelId) {
                                const oldChannel = this.ChannelStore?.getChannel?.(oldChannelId);
                                const channelName = oldChannel?.name || "голосовой канал";
                                this.showToast({ user, channelName, type: "leave" });
                                this.addLogEntry({ user, channelName, type: "leave" });
                            }
                        }
                    }

                    // Пользователь зашёл в новый канал
                    if (channelId) {
                        if (!this.channelUsers.has(channelId)) this.channelUsers.set(channelId, new Set());
                        const set = this.channelUsers.get(channelId);
                        if (!set.has(userId)) {
                            set.add(userId);
                            if (!this.settings.onlyMyChannel || channelId === this.myChannelId) {
                                const channel = this.ChannelStore?.getChannel?.(channelId);
                                const channelName = channel?.name || "голосовой канал";
                                this.showToast({ user, channelName, type: "join" });
                                this.addLogEntry({ user, channelName, type: "join" });
                            }
                        }
                    }
                }
            } catch (e) {
                console.error("[VoiceJoinLeaveNotifier] Ошибка обработки VOICE_STATE_UPDATES", e);
            }
        }

        // ---------------------------------------------------------------
        // Жизненный цикл плагина
        // ---------------------------------------------------------------
        start() {
            this.getModules();

            if (!this.VoiceStateStore || !this.Dispatcher || !this.ChannelStore || !this.UserStore) {
                BdApi.UI.showToast("VoiceJoinLeaveNotifier: не удалось найти нужные модули Discord. Плагин может не работать.", { type: "error" });
                console.error("[VoiceJoinLeaveNotifier] Отсутствуют модули", {
                    VoiceStateStore: !!this.VoiceStateStore,
                    Dispatcher: !!this.Dispatcher,
                    ChannelStore: !!this.ChannelStore,
                    UserStore: !!this.UserStore
                });
                window.__vjln_debug = {
                    Webpack: BdApi.Webpack,
                    hasGetAllModules: typeof BdApi.Webpack.getAllModules === "function",
                    tryFind: () => this.findDispatcher(BdApi.Webpack)
                };
                console.log("[VoiceJoinLeaveNotifier] Для отладки в консоли доступен window.__vjln_debug.tryFind()");
                return;
            }

            if (!this.unsubscribeFn) {
                console.warn("[VoiceJoinLeaveNotifier] Не найден метод unsubscribe/off у Dispatcher — плагин продолжит работать, но при выключении подписку на события снять не получится (не критично).");
            }

            BdApi.DOM.addStyle(config.info.name, css);
            this.buildInitialState();
            this.Dispatcher.subscribe("VOICE_STATE_UPDATES", this.handleVoiceStateUpdates);
        }

        stop() {
            if (this.Dispatcher && this.unsubscribeFn) {
                this.unsubscribeFn("VOICE_STATE_UPDATES", this.handleVoiceStateUpdates);
            }
            BdApi.DOM.removeStyle(config.info.name);
            this.removeContainer();
            this.channelUsers.clear();
            this.myChannelId = null;
        }

        // ---------------------------------------------------------------
        // UI настроек
        // ---------------------------------------------------------------
        makeSwitch(checked, onChange) {
            const label = document.createElement("label");
            label.className = "vjln-switch";

            const input = document.createElement("input");
            input.type = "checkbox";
            input.checked = checked;
            input.addEventListener("change", () => onChange(input.checked));

            const track = document.createElement("div");
            track.className = "vjln-switch-track";
            const thumb = document.createElement("div");
            thumb.className = "vjln-switch-thumb";
            track.appendChild(thumb);

            label.appendChild(input);
            label.appendChild(track);
            return label;
        }

        makeRow(labelText, descText, controlEl) {
            const row = document.createElement("div");
            row.className = "vjln-row";

            const labels = document.createElement("div");
            labels.className = "vjln-row-labels";
            const label = document.createElement("div");
            label.className = "vjln-row-label";
            label.textContent = labelText;
            labels.appendChild(label);
            if (descText) {
                const desc = document.createElement("div");
                desc.className = "vjln-row-desc";
                desc.textContent = descText;
                labels.appendChild(desc);
            }

            row.appendChild(labels);
            row.appendChild(controlEl);
            return row;
        }

        formatLogTime(ts) {
            const d = new Date(ts);
            const pad = (n) => String(n).padStart(2, "0");
            const now = new Date();
            const isToday = d.toDateString() === now.toDateString();
            const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
            return isToday ? time : `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${time}`;
        }

        renderLogList() {
            if (!this.logListEl) return;

            if (this.logCountEl) {
                this.logCountEl.textContent = `${this.log.length} записей`;
            }

            this.logListEl.innerHTML = "";

            if (this.log.length === 0) {
                const empty = document.createElement("div");
                empty.className = "vjln-log-empty";
                empty.textContent = "Пока пусто — записи появятся, как только кто-то зайдёт или выйдет из отслеживаемого войса.";
                this.logListEl.appendChild(empty);
                return;
            }

            for (const entry of this.log) {
                const row = document.createElement("div");
                row.className = "vjln-log-entry";

                const dot = document.createElement("div");
                dot.className = `vjln-log-dot ${entry.type}`;

                const avatar = document.createElement("img");
                avatar.className = "vjln-log-avatar";
                avatar.src = entry.avatar;

                const text = document.createElement("div");
                text.className = "vjln-log-text";
                text.innerHTML = `<b>${this.escapeHtml(entry.username)}</b> ${entry.type === "join" ? "зашёл в" : "вышел из"} «${this.escapeHtml(entry.channelName)}»`;

                const time = document.createElement("div");
                time.className = "vjln-log-time";
                time.textContent = this.formatLogTime(entry.time);

                row.appendChild(dot);
                row.appendChild(avatar);
                row.appendChild(text);
                row.appendChild(time);
                this.logListEl.appendChild(row);
            }
        }

        escapeHtml(str) {
            const div = document.createElement("div");
            div.textContent = str ?? "";
            return div.innerHTML;
        }

        getSettingsPanel() {
            const panel = document.createElement("div");
            panel.className = "vjln-settings";

            // ---------- Секция: отслеживание ----------
            const trackingSection = document.createElement("div");
            trackingSection.className = "vjln-section";

            const trackingTitle = document.createElement("div");
            trackingTitle.className = "vjln-section-title";
            trackingTitle.textContent = "Отслеживание";
            trackingSection.appendChild(trackingTitle);

            const guildRow = this.makeRow(
                "Только сервер, который открыт сейчас",
                "Работает, если выключено «Только мой войс» ниже",
                this.makeSwitch(this.settings.onlyCurrentGuild, (val) => {
                    this.settings.onlyCurrentGuild = val;
                    this.saveSettings();
                })
            );

            const myChannelSwitchEl = this.makeSwitch(this.settings.onlyMyChannel, (val) => {
                this.settings.onlyMyChannel = val;
                this.saveSettings();
                guildRow.classList.toggle("vjln-row-disabled", val);
            });
            const myChannelRow = this.makeRow(
                "Только мой войс",
                "Показывать уведомления только о том канале, в котором сейчас сижу я",
                myChannelSwitchEl
            );

            guildRow.classList.toggle("vjln-row-disabled", this.settings.onlyMyChannel);

            trackingSection.appendChild(myChannelRow);
            trackingSection.appendChild(guildRow);
            panel.appendChild(trackingSection);

            // ---------- Секция: уведомления ----------
            const notifSection = document.createElement("div");
            notifSection.className = "vjln-section";

            const notifTitle = document.createElement("div");
            notifTitle.className = "vjln-section-title";
            notifTitle.textContent = "Всплывающие уведомления";
            notifSection.appendChild(notifTitle);

            notifSection.appendChild(this.makeRow(
                "Показывать вход в войс",
                null,
                this.makeSwitch(this.settings.showJoin, (val) => {
                    this.settings.showJoin = val;
                    this.saveSettings();
                })
            ));

            notifSection.appendChild(this.makeRow(
                "Показывать выход из войса",
                null,
                this.makeSwitch(this.settings.showLeave, (val) => {
                    this.settings.showLeave = val;
                    this.saveSettings();
                })
            ));

            const positionSelect = document.createElement("select");
            positionSelect.className = "vjln-select";
            [
                ["top-right", "Сверху справа"],
                ["top-left", "Сверху слева"],
                ["bottom-right", "Снизу справа"],
                ["bottom-left", "Снизу слева"]
            ].forEach(([value, labelText]) => {
                const opt = document.createElement("option");
                opt.value = value;
                opt.textContent = labelText;
                if (value === this.settings.position) opt.selected = true;
                positionSelect.appendChild(opt);
            });
            positionSelect.addEventListener("change", () => {
                this.settings.position = positionSelect.value;
                this.saveSettings();
                this.removeContainer();
            });
            notifSection.appendChild(this.makeRow("Позиция на экране", null, positionSelect));

            const durationInput = document.createElement("input");
            durationInput.type = "number";
            durationInput.className = "vjln-number";
            durationInput.min = "1000";
            durationInput.step = "500";
            durationInput.value = this.settings.duration;
            durationInput.addEventListener("change", () => {
                const val = parseInt(durationInput.value, 10);
                if (!isNaN(val) && val >= 1000) {
                    this.settings.duration = val;
                    this.saveSettings();
                }
            });
            notifSection.appendChild(this.makeRow("Длительность показа (мс)", null, durationInput));

            panel.appendChild(notifSection);

            // ---------- Секция: журнал ----------
            const logSection = document.createElement("div");
            logSection.className = "vjln-section";

            const logTitle = document.createElement("div");
            logTitle.className = "vjln-section-title";
            logTitle.textContent = "Журнал событий";
            logSection.appendChild(logTitle);

            logSection.appendChild(this.makeRow(
                "Вести журнал",
                "Сохранять историю входов/выходов, чтобы посмотреть её позже",
                this.makeSwitch(this.settings.logEnabled, (val) => {
                    this.settings.logEnabled = val;
                    this.saveSettings();
                })
            ));

            const logHeader = document.createElement("div");
            logHeader.className = "vjln-log-header";

            this.logCountEl = document.createElement("div");
            this.logCountEl.className = "vjln-log-count";
            this.logCountEl.textContent = `${this.log.length} записей`;

            const clearBtn = document.createElement("button");
            clearBtn.className = "vjln-btn vjln-btn-danger";
            clearBtn.textContent = "Очистить журнал";
            clearBtn.addEventListener("click", () => this.clearLog());

            logHeader.appendChild(this.logCountEl);
            logHeader.appendChild(clearBtn);
            logSection.appendChild(logHeader);

            this.logListEl = document.createElement("div");
            this.logListEl.className = "vjln-log-list";
            logSection.appendChild(this.logListEl);
            this.renderLogList();

            panel.appendChild(logSection);

            return panel;
        }
    };
})();
