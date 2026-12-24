/**
 * @name VoiceJoinLeaveNotifier
 * @author karieno
 * @version 1.2.1
 * @description Временно показывает всплывающие уведомления о том, кто зашёл или вышел из голосового канала.
 * @source https://docs.betterdiscord.app
 */

module.exports = (() => {
    const config = {
        info: {
            name: "VoiceJoinLeaveNotifier",
            version: "1.2.1",
            description: "Временно показывает всплывающие уведомления о том, кто зашёл или вышел из голосового канала."
        },
        defaultSettings: {
            duration: 5000,         // сколько мс держать уведомление на экране
            position: "top-right",  // top-right | top-left | bottom-right | bottom-left
            onlyMyChannel: true,    // показывать только для войса, в котором сижу я
            onlyCurrentGuild: true, // (если onlyMyChannel выключен) показывать только для текущего открытого сервера
            showJoin: true,
            showLeave: true,
            logEnabled: true,       // вести журнал событий
            logLimit: 200           // сколько последних записей хранить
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
            const getStore = (name, filter) => {
                try {
                    if (typeof Webpack.getStore === "function") {
                        const s = Webpack.getStore(name);
                        if (s) return s;
                    }
                } catch (e) {}
                try {
                    return Webpack.getModule(filter);
                } catch (e) {
                    return null;
                }
            };

            this.VoiceStateStore = getStore("VoiceStateStore", m => m?.getVoiceStatesForChannel && m?.getAllVoiceStates);
            this.ChannelStore = getStore("ChannelStore", m => m?.getChannel && m?.hasChannel);
            this.UserStore = getStore("UserStore", m => m?.getCurrentUser && m?.getUser);
            this.GuildStore = getStore("GuildStore", m => m?.getGuild && m?.getGuilds);
            this.SelectedGuildStore = getStore("SelectedGuildStore", m => m?.getGuildId && m?.getLastSelectedGuildId);

            this.Dispatcher = this.findDispatcher(Webpack);

            if (this.Dispatcher) {
                this.unsubscribeFn = (typeof this.Dispatcher.unsubscribe === "function" && this.Dispatcher.unsubscribe.bind(this.Dispatcher))
                    || (typeof this.Dispatcher.off === "function" && this.Dispatcher.off.bind(this.Dispatcher))
                    || null;
            }
        }

        findDispatcher(Webpack) {
            const isDispatcher = (m) => !!m && typeof m.dispatch === "function" && typeof m.subscribe === "function";

            // 1. Достаём _dispatcher из известных Flux-сторов — самый надёжный способ
            for (const store of [this.UserStore, this.ChannelStore, this.VoiceStateStore, this.GuildStore]) {
                if (!store) continue;
                try {
                    if (isDispatcher(store._dispatcher)) return store._dispatcher;
                    const proto = Object.getPrototypeOf(store);
                    if (proto && isDispatcher(proto._dispatcher)) return proto._dispatcher;
                } catch (e) {}
            }

            // 2. Через getByKeys (если поддерживается)
            try {
                if (typeof Webpack.getByKeys === "function") {
                    const mod = Webpack.getByKeys("dispatch", "subscribe");
                    if (isDispatcher(mod)) return mod;
                    if (mod && isDispatcher(mod.default)) return mod.default;
                }
            } catch (e) {}

            // 3. Старый способ через getModule
            try {
                let mod = Webpack.getModule(isDispatcher);
                if (isDispatcher(mod)) return mod;
                mod = Webpack.getModule(m => isDispatcher(m?.default));
                if (mod && isDispatcher(mod.default)) return mod.default;
            } catch (e) {}

            return null;
        }

        // ---------------------------------------------------------------
        // Состояние войсов
        // ---------------------------------------------------------------
        buildInitialState() {
            try {
                const myId = this.UserStore?.getCurrentUser?.()?.id;
                const all = this.VoiceStateStore?.getAllVoiceStates?.();
                this.channelUsers.clear();
                this.myChannelId = null;

                if (all) {
                    const processState = (state) => {
                        if (!state) return;
                        const userId = state.userId ?? state.user_id;
                        const channelId = state.channelId ?? state.channel_id;
                        if (userId && channelId) {
                            if (!this.channelUsers.has(channelId)) this.channelUsers.set(channelId, new Set());
                            this.channelUsers.get(channelId).add(userId);
                            if (myId && userId === myId) {
                                this.myChannelId = channelId;
                            }
                        }
                    };

                    for (const guildStates of Object.values(all)) {
                        if (!guildStates || typeof guildStates !== "object") continue;
                        for (const val of Object.values(guildStates)) {
                            if (!val || typeof val !== "object") continue;
                            if ("channelId" in val || "channel_id" in val) {
                                processState(val);
                            } else {
                                for (const inner of Object.values(val)) processState(inner);
                            }
                        }
                    }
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
                const updates = event?.voiceStates ?? event?.voice_states;
                if (!Array.isArray(updates) || updates.length === 0) return;

                const myId = this.UserStore?.getCurrentUser?.()?.id;
                const currentGuildId = this.SelectedGuildStore?.getGuildId?.()
                    ?? this.SelectedGuildStore?.getLastSelectedGuildId?.()
                    ?? this.ChannelStore?.getLastSelectedGuildId?.();

                // 1. Сначала обновляем свой текущий канал (только если channelId реально передан)
                if (myId) {
                    for (const state of updates) {
                        const userId = state.userId ?? state.user_id;
                        if (userId !== myId) continue;

                        if ("channelId" in state && state.channelId !== undefined) {
                            this.myChannelId = state.channelId || null;
                        } else if ("channel_id" in state && state.channel_id !== undefined) {
                            this.myChannelId = state.channel_id || null;
                        }
                    }
                }

                // 2. Обрабатываем только те апдейты, где реально меняется канал (мут/деф/стрим пропускаем)
                for (const state of updates) {
                    const userId = state.userId ?? state.user_id;
                    if (!userId) continue;

                    const hasChannel = ("channelId" in state && state.channelId !== undefined)
                        || ("channel_id" in state && state.channel_id !== undefined);
                    const hasOldChannel = ("oldChannelId" in state && state.oldChannelId !== undefined)
                        || ("old_channel_id" in state && state.old_channel_id !== undefined);

                    // Если это просто мут/деф/видео — пропускаем, канал не менялся
                    if (!hasChannel && !hasOldChannel) continue;

                    const rawChannelId = state.channelId !== undefined ? state.channelId : state.channel_id;
                    const rawOldChannelId = state.oldChannelId !== undefined ? state.oldChannelId : state.old_channel_id;

                    const channelId = rawChannelId === undefined ? null : (rawChannelId || null);

                    // Старый канал: из события или из нашей карты channelUsers
                    let oldChannelId = rawOldChannelId || null;
                    if (!oldChannelId) {
                        for (const [chId, usersSet] of this.channelUsers.entries()) {
                            if (usersSet.has(userId)) {
                                oldChannelId = chId;
                                break;
                            }
                        }
                    }

                    // Если канал не поменялся — просто синхронизируем Set и выходим
                    if (oldChannelId === channelId) {
                        if (channelId) {
                            if (!this.channelUsers.has(channelId)) this.channelUsers.set(channelId, new Set());
                            this.channelUsers.get(channelId).add(userId);
                        }
                        continue;
                    }

                    const guildId = state.guildId ?? state.guild_id ?? null;

                    // Убираем из старого канала
                    if (oldChannelId && oldChannelId !== channelId) {
                        const set = this.channelUsers.get(oldChannelId);
                        if (set) {
                            set.delete(userId);
                            if (set.size === 0) this.channelUsers.delete(oldChannelId);
                        }

                        if (this.isChannelTracked(oldChannelId, guildId, currentGuildId)) {
                            const user = this.UserStore?.getUser?.(userId);
                            if (user) {
                                const oldChannel = this.ChannelStore?.getChannel?.(oldChannelId);
                                const oldName = oldChannel?.name || "голосовой канал";
                                this.showToast({ user, channelName: oldName, type: "leave" });
                                this.addLogEntry({ user, channelName: oldName, type: "leave" });
                            }
                        }
                    }

                    // Добавляем в новый канал
                    if (channelId) {
                        if (!this.channelUsers.has(channelId)) this.channelUsers.set(channelId, new Set());
                        const set = this.channelUsers.get(channelId);
                        const wasIn = set.has(userId);
                        set.add(userId);

                        if (!wasIn && channelId !== oldChannelId && this.isChannelTracked(channelId, guildId, currentGuildId)) {
                            const user = this.UserStore?.getUser?.(userId);
                            if (user) {
                                const channel = this.ChannelStore?.getChannel?.(channelId);
                                const name = channel?.name || "голосовой канал";
                                this.showToast({ user, channelName: name, type: "join" });
                                this.addLogEntry({ user, channelName: name, type: "join" });
                            }
                        }
                    }
                }
            } catch (e) {
                console.error("[VoiceJoinLeaveNotifier] Ошибка обработки VOICE_STATE_UPDATES", e);
            }
        }

        isChannelTracked(channelId, guildId, currentGuildId) {
            if (this.settings.onlyMyChannel) {
                return !!this.myChannelId && channelId === this.myChannelId;
            }
            if (this.settings.onlyCurrentGuild && currentGuildId && guildId && guildId !== currentGuildId) {
                return false;
            }
            return true;
        }

        // ---------------------------------------------------------------
        // Жизненный цикл плагина
        // ---------------------------------------------------------------
        start() {
            console.log("[VoiceJoinLeaveNotifier] start() вызван");
            this.getModules();

            console.log("[VoiceJoinLeaveNotifier] Модули:", {
                VoiceStateStore: !!this.VoiceStateStore,
                Dispatcher: !!this.Dispatcher,
                ChannelStore: !!this.ChannelStore,
                UserStore: !!this.UserStore
            });

            if (!this.VoiceStateStore || !this.Dispatcher || !this.ChannelStore || !this.UserStore) {
                BdApi.UI.showToast("VoiceJoinLeaveNotifier: не удалось найти нужные модули Discord. Плагин может не работать.", { type: "error" });
                console.error("[VoiceJoinLeaveNotifier] Отсутствуют модули");
                return;
            }

            BdApi.DOM.addStyle(config.info.name, css);
            this.buildInitialState();
            this.Dispatcher.subscribe("VOICE_STATE_UPDATES", this.handleVoiceStateUpdates);
            console.log("[VoiceJoinLeaveNotifier] Подписка на VOICE_STATE_UPDATES активна");
        }

        stop() {
            console.log("[VoiceJoinLeaveNotifier] stop() вызван");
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
