// 統合版（kids_roman-typing_unified）学習進捗UI
// こども向け成長表示・できたずかん・補助者ダッシュボード・5パターンテストデータ比較・印刷シート
(function (root) {
    'use strict';

    const UIState = {
        supporterTab: 'overview',
        alphaFilter: 'all',
        historyFilter: 'all',
        settingsOpen: false,
        criteriaOpen: false,
        kidRomajiView: 'row', // 'row' | 'table'
        kidUraView: 'row'     // 'row' | 'table'
    };

    // 50音表配列（添付「あいうえお ひょう」準拠：右→左、上→下）
    const OMOTE_50ON_GRID = [
        ['わ', 'ら', 'や', 'ま', 'は', 'な', 'た', 'さ', 'か', 'あ'],
        ['',   'り', '',   'み', 'ひ', 'に', 'ち', 'し', 'き', 'い'],
        ['を', 'る', 'ゆ', 'む', 'ふ', 'ぬ', 'つ', 'す', 'く', 'う'],
        ['',   'れ', '',   'め', 'へ', 'ね', 'て', 'せ', 'け', 'え'],
        ['ん', 'ろ', 'よ', 'も', 'ほ', 'の', 'と', 'そ', 'こ', 'お']
    ];
    const URA_DAKU_GRID = [
        ['ぱ', 'ば', 'だ', 'ざ', 'が'],
        ['ぴ', 'び', 'ぢ', 'じ', 'ぎ'],
        ['ぷ', 'ぶ', 'づ', 'ず', 'ぐ'],
        ['ぺ', 'べ', 'で', 'ぜ', 'げ'],
        ['ぽ', 'ぼ', 'ど', 'ぞ', 'ご']
    ];
    const URA_YOON_TOP_GRID = [
        ['りゃ', 'みゃ', 'ひゃ', 'にゃ', 'ちゃ', 'しゃ', 'きゃ'],
        ['りゅ', 'みゅ', 'ひゅ', 'にゅ', 'ちゅ', 'しゅ', 'きゅ'],
        ['りょ', 'みょ', 'ひょ', 'にょ', 'ちょ', 'しょ', 'きょ']
    ];
    const URA_YOON_BOT_GRID = [
        ['ぴゃ', 'びゃ', 'じゃ', 'ぎゃ'],
        ['ぴゅ', 'びゅ', 'じゅ', 'ぎゅ'],
        ['ぴょ', 'びょ', 'じょ', 'ぎょ']
    ];

    function getActiveRomajiStyle() {
        return (typeof RomajiStyle !== 'undefined' && typeof RomajiStyle.getStyle === 'function')
            ? RomajiStyle.getStyle()
            : 'kunrei';
    }

    function getKanaRomajiLabel(kana, style) {
        if (typeof RomajiStyle !== 'undefined' && typeof RomajiStyle.getKanaRomaji === 'function') {
            return RomajiStyle.getKanaRomaji(kana, style);
        }
        return '';
    }

    function renderKidKanaGridHtml(grid, kanaMap, romajiStyle, isUra) {
        const cols = (grid[0] && grid[0].length) || 5;
        const gridCls = isUra ? 'kid-kana-grid kid-kana-grid--ura' : 'kid-kana-grid';
        const cells = [];
        grid.forEach(row => {
            row.forEach(ch => {
                if (!ch) {
                    cells.push('<div class="kid-kana-cell empty" aria-hidden="true"></div>');
                    return;
                }
                const info = kanaMap && kanaMap[ch];
                const st = info ? info.kidStatus : 'untested';
                const isMulti = ch.length >= 2;
                const badge = st === 'mastered' ? '✓' : (st === 'overcome' ? '👍' : '');
                const showRomaji = st !== 'untested';
                const romaji = showRomaji ? getKanaRomajiLabel(ch, romajiStyle) : '';
                const statusWord = st === 'mastered' ? 'できた' : (st === 'overcome' ? 'グッド' : (st === 'weak' ? 'もうすこし' : 'まだ'));
                cells.push(
                    `<div class="kid-kana-cell ${st}${isMulti ? ' multi' : ''}" title="${escapeHtml(ch)}${romaji ? `（${escapeHtml(romaji)}）` : ''}：${statusWord}" aria-label="${escapeHtml(ch)} ${statusWord}">` +
                    (badge ? `<span class="kid-kana-badge" aria-hidden="true">${badge}</span>` : '') +
                    `<span class="kid-kana-char">${escapeHtml(ch)}</span>` +
                    (romaji ? `<span class="kid-kana-romaji">${escapeHtml(romaji)}</span>` : '') +
                    `</div>`
                );
            });
        });
        return `<div class="${gridCls}" data-cols="${cols}" style="--cols:${cols};">${cells.join('')}</div>`;
    }

    function getPM() {
        return root.ProgressManager || (typeof ProgressManager !== 'undefined' ? ProgressManager : null);
    }

    function escapeHtml(val) {
        return String(val == null ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function renderStarsHtml(count, extraClass) {
        const c = Math.max(0, Math.min(3, Number(count) || 0));
        let html = `<span class="${extraClass || 'step-stars'}" aria-label="ほし${c}こ">`;
        for (let i = 1; i <= 3; i++) {
            html += `<span class="${i <= c ? 'star-on' : 'star-off'}">★</span>`;
        }
        html += '</span>';
        return html;
    }

    function formatDateShort(iso) {
        if (!iso) return '-';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return '-';
        return `${d.getMonth() + 1}/${d.getDate()}`;
    }

    function formatDateTime(iso) {
        if (!iso) return '-';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return '-';
        return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    function formatDuration(sec) {
        const s = Math.max(0, Math.round(Number(sec) || 0));
        if (s < 60) return `${s}秒`;
        const m = Math.floor(s / 60);
        const r = s % 60;
        return r > 0 ? `${m}分${r}秒` : `${m}分`;
    }

    function formatSettingsTags(session) {
        const PM = getPM();
        const st = session.settings || {};
        const tags = [];
        if (st.voiceMode === 'en') tags.push('えいご');
        if (st.voiceMode === 'ja') tags.push('にほんご');
        if (st.questionCount) tags.push(`${st.questionCount}問`);
        if (st.questionOrder === 'weak_first') tags.push('にがて優先');
        if (st.questionOrder === 'random') tags.push('ランダム');
        if (st.genre && PM && PM.GENRE_LABELS[st.genre]) tags.push(PM.GENRE_LABELS[st.genre]);
        if (st.romajiStyle === 'hepburn') tags.push('ヘボン式');
        if (st.romajiStyle === 'kunrei') tags.push('訓令式');
        if (st.spellHint === false) tags.push('おてほんOFF');
        if (st.shortestCount > 0) tags.push(`最短${st.shortestCount}回`);
        if (st.speed === 'slow') tags.push('ゆっくり');
        if (st.speed === 'normal') tags.push('ふつう');
        if (st.speed === 'fast') tags.push('はやい');
        if (st.mode === 'nomiss') tags.push('ノーミス');
        if (st.mode === 'time' && st.time) tags.push(`${st.time}秒`);
        if (st.mode === 'progress') tags.push('つぎの行優先');
        if (st.mode === 'step') tags.push('じゅんばん');
        if (st.mode === 'random') tags.push('シャッフル');
        if (st.hint === false) tags.push('ヒントOFF');
        if (st.hint === true) tags.push('ヒントON');
        if (Array.isArray(st.selectedRows) && st.selectedRows.length > 0) {
            if ((session.stepId === 'roman0_ura' || session.stepId === 'roman2_ura') && PM && PM.URA_ROW_ORDER && PM.URA_ROW_LABELS) {
                if (st.selectedRows.length >= PM.URA_ROW_ORDER.length) {
                    tags.push('全8グループ');
                } else {
                    const labels = st.selectedRows.map(rk => PM.URA_ROW_SHORT_LABELS ? (PM.URA_ROW_SHORT_LABELS[rk] || rk) : (PM.URA_ROW_LABELS[rk] || rk));
                    tags.push(`群:${labels.join('・')}`);
                }
            } else if (st.selectedRows.length >= 10) {
                tags.push('全10行');
            } else {
                const labels = st.selectedRows
                    .map(rk => (PM && PM.ROW_LABELS[rk]) || rk)
                    .map(l => l.replace('行', ''));
                tags.push(`行:${labels.join('・')}`);
            }
        }
        return tags;
    }

    function showToast(msg) {
        const old = document.getElementById('pui-toast');
        if (old) old.remove();
        const el = document.createElement('div');
        el.id = 'pui-toast';
        el.className = 'sup-toast';
        el.textContent = msg;
        document.body.appendChild(el);
        setTimeout(() => {
            if (el.parentNode) el.remove();
        }, 2500);
    }

    // ===== ゲーム内リザルト：コンパクト成長バナー（GEMINI.md準拠・重複CTAなし） =====
    function renderGameResultBanner(containerEl, feedback) {
        if (!containerEl || !feedback) return;
        const { step, nextEval, isNewBestAccuracy, isNewBestScore, accuracyDiff, overcomeItems } = feedback;

        const chips = [];
        if (isNewBestAccuracy || isNewBestScore) {
            chips.push('<span class="gpb-chip gpb-chip-best">🏆 じこベスト！</span>');
        }
        if (accuracyDiff !== null && accuracyDiff > 0) {
            chips.push(`<span class="gpb-chip gpb-chip-up">📈 まえより +${accuracyDiff}%</span>`);
        }
        if (overcomeItems && overcomeItems.length > 0) {
            chips.push(`<span class="gpb-chip gpb-chip-revenge">👍 グッド：${overcomeItems.map(escapeHtml).join('・')}</span>`);
        }

        let statusClass = '';
        let statusText = '';
        let hintLine = '';
        const isAlphaStep = Boolean(step && ['abc_b', 'abc_read', 'abc_s', 'abc_upper'].includes(step.id));
        const isFinalOrEx = Boolean(step && (step.id === 'roman2' || step.id === 'roman0_ura' || step.id === 'roman_puzzle_ura' || step.id === 'roman2_ura'));
        const justPassed = Boolean(feedback.justPassed);
        let meterHtml = '';

        if (isAlphaStep) {
            const remAfter = nextEval && typeof nextEval.remainingLettersCount === 'number'
                ? Math.max(0, nextEval.remainingLettersCount)
                : null;
            const remBefore = feedback.prevEval && typeof feedback.prevEval.remainingLettersCount === 'number'
                ? Math.max(0, feedback.prevEval.remainingLettersCount)
                : remAfter;
            if (remAfter !== null && (remAfter > 0 || justPassed)) {
                const afterCleared = Math.max(0, 26 - remAfter);
                const beforeCleared = Math.max(0, 26 - (remBefore !== null ? remBefore : remAfter));
                const gained = Math.max(0, afterCleared - beforeCleared);
                const pct = Math.round((afterCleared / 26) * 100);
                const isDone = remAfter === 0;
                const gainHtml = gained > 0 ? `<span class="gpb-gain-pill">こんかい +${gained}！</span>` : '';
                const noteHtml = (!isDone && nextEval.advancementMode === 'auto')
                    ? `<div class="gpb-meter-note">あと ${remAfter}もじで つぎへ いけるよ！</div>`
                    : '';
                meterHtml = `
                    <div class="gpb-meter" aria-label="AからZ ぜんぶクリアまで ${afterCleared} / 26 もじ">
                        <div class="gpb-meter-top">
                            <span class="gpb-meter-label">${isDone ? 'A〜Z ぜんぶクリア！' : 'A〜Z ぜんぶクリアまで'}</span>
                            <span class="gpb-meter-count-wrap">
                                ${gainHtml}
                                <span class="gpb-meter-count${isDone ? ' is-done' : ''}">${afterCleared} / 26 もじ</span>
                            </span>
                        </div>
                        <div class="gpb-meter-track">
                            <div class="gpb-meter-fill${isDone ? ' gpb-meter-fill--done' : ''}" style="width: ${pct}%;"></div>
                        </div>
                        ${noteHtml}
                    </div>
                `;
            }
        }

        if (feedback.isFullPerfect) {
            statusClass = 'perfect';
            statusText = '👑 ぜんぶ パーフェクト！';
        } else {
            if (feedback.isSessionNoMiss) {
                chips.unshift('<span class="gpb-chip gpb-chip-nomiss">✨ ノーミス！</span>');
            }
            if (nextEval.status === 'perfect') {
                statusClass = 'perfect';
                statusText = '👑 パーフェクト たっせいずみ！';
            } else if (nextEval.master) {
                statusClass = 'pass';
                statusText = '🏅 マスター！';
            } else if (justPassed) {
                statusClass = 'pass';
                if (isAlphaStep) {
                    statusText = '🎉 26もじ ぜんぶ クリア！';
                } else if (isFinalOrEx) {
                    statusText = '🎉 クリア おめでとう！';
                } else {
                    statusText = '🎉 クリア！ つぎへ すすめるよ！';
                }
            } else if (nextEval.effectivePassed) {
                statusClass = 'pass';
                if (nextEval.advancementMode === 'manual') {
                    statusText = '💮 ごうかくスタンプ ずみ！';
                } else {
                    statusText = '✨ つぎへ すすんでOK！';
                }
            } else if (nextEval.advancementMode === 'manual') {
                statusClass = 'manual';
                statusText = '💮 おとなに みせて スタンプをもらおう';
                hintLine = `めやす：${escapeHtml(step.passHintKid)}`;
            } else {
                statusText = 'つぎへ すすむめやす';
                hintLine = meterHtml ? '' : escapeHtml(step.passHintKid);
            }
        }

        let uraUnlockBannerHtml = '';
        if (feedback.justUnlockedUra && feedback.justUnlockedUraMaster) {
            uraUnlockBannerHtml = `
                <div class="ura-unlock-banner" role="status">
                    <p class="ura-unlock-title">✨ ひみつの ステージ はっけん！</p>
                    <p class="ura-unlock-desc">50おん クリア おめでとう！<br>「うら・つなぎ」と「うら・マスター」が ひらいたよ！</p>
                    <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px;">
                        <a href="roman2.html?mode=ura" class="ura-unlock-cta">✨ うら・マスター へ →</a>
                        <a href="roman0.html?mode=ura" class="ura-unlock-cta" style="background:#FFFFFF; color:#312E81; box-shadow:0 4px 0 #C4B5FD;">うら・つなぎ へ</a>
                    </div>
                </div>
            `;
        } else if (feedback.justUnlockedUraMaster) {
            uraUnlockBannerHtml = `
                <div class="ura-unlock-banner" role="status">
                    <p class="ura-unlock-title">✨ ひみつの ステージ はっけん！</p>
                    <p class="ura-unlock-desc">50おん マスター おめでとう！<br>「うら・ローマじ マスター」が ひらいたよ！</p>
                    <a href="roman2.html?mode=ura" class="ura-unlock-cta">✨ うら・マスター へ →</a>
                </div>
            `;
        } else if (feedback.justUnlockedUra) {
            uraUnlockBannerHtml = `
                <div class="ura-unlock-banner" role="status">
                    <p class="ura-unlock-title">✨ ひみつの ステージ はっけん！</p>
                    <p class="ura-unlock-desc">50おん クリア おめでとう！<br>「うら・ローマじ つなぎ」が ひらいたよ！</p>
                    <a href="roman0.html?mode=ura" class="ura-unlock-cta">✨ うら・つなぎ へ →</a>
                </div>
            `;
        } else if (feedback.justUnlockedUraPuzzle) {
            uraUnlockBannerHtml = `
                <div class="ura-unlock-banner" role="status">
                    <p class="ura-unlock-title">✨ ひみつの ステージ はっけん！</p>
                    <p class="ura-unlock-desc">「うら・もじあつめ パズル」が ひらいたよ！</p>
                    <a href="roman_puzzle.html?mode=ura" class="ura-unlock-cta">✨ うら・パズル へ →</a>
                </div>
            `;
        }

        const bannerClass = 'game-progress-banner' + (justPassed ? ' game-progress-banner--just-passed' : '');
        containerEl.innerHTML = `
            <div class="${bannerClass}">
                <div class="gpb-header">
                    ${renderStarsHtml(nextEval.autoStars, 'gpb-stars')}
                    <span class="gpb-status-text ${statusClass}">${statusText}</span>
                </div>
                ${chips.length > 0 ? `<div class="gpb-badges">${chips.join('')}</div>` : ''}
                ${meterHtml}
                ${hintLine ? `<div class="gpb-hint-line">${hintLine}</div>` : ''}
            </div>
            ${uraUnlockBannerHtml}
        `;
    }

    // ===== テストモード切替バー（ポータルでテストデータ表示中のみ出現） =====
    function renderSampleBar() {
        const PM = getPM();
        if (!PM) return;
        const data = PM.load();
        const existing = document.getElementById('pui-sample-bar');

        if (!data.samplePresetId) {
            if (existing) existing.remove();
            document.body.classList.remove('has-sample-bar');
            return;
        }

        document.body.classList.add('has-sample-bar');
        const presets = PM.getSamplePresets();
        let bar = existing;
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'pui-sample-bar';
            bar.className = 'pui-sample-bar';
            document.body.appendChild(bar);
        }

        const hasBackup = PM.hasRealDataBackup();
        const btns = presets.map(p => `
            <button type="button" class="pui-sample-btn ${data.samplePresetId === p.id ? 'active' : ''}"
                onclick="ProgressUI.applySamplePreset('${p.id}', false)">${escapeHtml(p.label)}</button>
        `).join('');

        bar.innerHTML = `
            <span class="pui-sample-label">🧪 テスト表示中:</span>
            ${btns}
            <button type="button" class="pui-sample-btn compare" onclick="ProgressUI.openSupporterDashboard('compare')">比較</button>
            <button type="button" class="pui-sample-btn exit" onclick="ProgressUI.exitSampleMode()">${hasBackup ? '実データに戻す' : '終了'}</button>
        `;
    }

    // ===== こども向け「できた！ずかん」モーダル =====
    function openKidModal() {
        const PM = getPM();
        if (!PM) return;
        closeOverlay('kid-zukan-overlay');

        const summary = PM.getSupporterSummary();
        const recId = summary.recommendedStep ? summary.recommendedStep.id : null;

        const roadmapHtml = summary.evaluations.map(ev => {
            const cls = ev.status === 'perfect'
                ? 'perfect'
                : (ev.status === 'master'
                    ? 'master'
                    : (ev.effectivePassed ? 'passed' : (recId === ev.stepId ? 'recommended' : (ev.playCount > 0 ? 'playing' : ''))));
            const mark = ev.status === 'perfect'
                ? '👑 パーフェクト'
                : (ev.status === 'master'
                    ? '🏅 マスター'
                    : (ev.effectivePassed ? '🎉 クリア' : (recId === ev.stepId ? '👉 いまここ' : (ev.playCount > 0 ? 'もうすこし' : 'まだ'))));
            return `
                <div class="kid-roadmap-item ${cls}">
                    <div style="font-size:12px; font-weight:800; color:#475569;">${ev.step.number}だんめ ${mark}</div>
                    <div style="font-size:13px; font-weight:800; color:#1E293B;">${escapeHtml(ev.step.title)}</div>
                    <div style="display:flex; align-items:center; justify-content:space-between;">
                        ${renderStarsHtml(ev.autoStars)}
                        <span style="font-size:11px; color:#64748B; font-weight:700;">${ev.playCount > 0 ? `${ev.playCount}かい` : ''}</span>
                    </div>
                </div>
            `;
        }).join('');

        const azHtml = PM.ALPHABET.map(ch => {
            const l = summary.alphabet.letters[ch];
            let cls = '';
            let sub = '';
            if (l.kidStatus === 'overcome') { cls = 'overcome'; sub = '👍'; }
            else if (l.kidStatus === 'mastered') { cls = 'mastered'; sub = '✓'; }
            else if (l.kidStatus === 'weak') { cls = 'weak'; sub = ''; }
            return `<div class="kid-az-cell ${cls}"><span>${ch}</span>${sub ? `<span class="kid-az-sub">${sub}</span>` : ''}</div>`;
        }).join('');

        const romajiStyle = getActiveRomajiStyle();
        const romajiStyleLabel = romajiStyle === 'hepburn' ? 'ヘボンしき' : 'くんれいしき';
        const omoteKana = (summary.romaji && summary.romaji.omoteKana)
            || (typeof PM.getKanaAnalytics === 'function' ? PM.getKanaAnalytics('omote') : { kanaMap: {}, clearedCount: 0, totalCount: 46, allCleared: false });
        const uraKana = (summary.romaji && summary.romaji.uraKana)
            || (typeof PM.getKanaAnalytics === 'function' ? PM.getKanaAnalytics('ura') : { kanaMap: {}, clearedCount: 0, totalCount: 58, allCleared: false });

        const rowHtml = PM.ROW_ORDER.map(rk => {
            const r5 = summary.romaji.step5Rows[rk];
            const r8 = summary.romaji.step8Rows[rk];
            const cleared = r8.cleared || r5.cleared;
            const tried = r5.tested > 0 || r8.tested > 0;
            const cls = cleared ? 'cleared' : (tried ? 'tried' : '');
            const mark = r8.cleared ? '💮 できた' : (r5.cleared ? '✓ できた' : (tried ? 'もうすこし' : 'まだ'));
            const kanaLabel = PM.ROW_LABELS[rk].replace('行', '');
            return `<div class="kid-row-card ${cls}"><div class="kid-row-kana">${kanaLabel}</div><div style="font-size:11px; margin-top:2px;">${mark}</div></div>`;
        }).join('');

        const omoteBodyHtml = UIState.kidRomajiView === 'table'
            ? `
                <div class="kid-kana-meta">
                    <span class="kid-kana-count ${omoteKana.allCleared ? 'complete' : ''}">
                        ${omoteKana.allCleared ? '🎉 46もじ コンプリート！' : `できた ${omoteKana.clearedCount} / ${omoteKana.totalCount} もじ`}
                    </span>
                    <span class="kid-kana-note">5だんめ（ローマじ つなぎ）の きろく</span>
                    <span class="kid-kana-style-tag">${romajiStyleLabel}</span>
                </div>
                <div class="kid-kana-table-scroll">
                    ${renderKidKanaGridHtml(OMOTE_50ON_GRID, omoteKana.kanaMap, romajiStyle, false)}
                </div>
            `
            : `<div class="kid-row-grid">${rowHtml}</div>`;

        const overcomeBanner = summary.alphabet.kidOvercomeList.length > 0
            ? `<div style="background:#FEF9C3; border:2px solid #FACC15; border-radius:14px; padding:10px 14px; margin-bottom:14px; font-size:14px; font-weight:800; color:#854D0E;">
                👍 グッド！ にがてだった「${summary.alphabet.kidOvercomeList.map(l => escapeHtml(l.char)).join('・')}」が できたよ！
               </div>`
            : '';

        const overlay = document.createElement('div');
        overlay.id = 'kid-zukan-overlay';
        overlay.className = 'pui-overlay';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeOverlay('kid-zukan-overlay');
        });
        const uraUnlocked = typeof PM.isUraUnlocked === 'function' && PM.isUraUnlocked();
        const uraPuzzleUnlocked = typeof PM.isUraPuzzleUnlocked === 'function' && PM.isUraPuzzleUnlocked();
        const uraMasterUnlocked = typeof PM.isUraMasterUnlocked === 'function' && PM.isUraMasterUnlocked();
        const uraSectionHtml = ((uraUnlocked || uraPuzzleUnlocked || uraMasterUnlocked) && summary.romaji && summary.romaji.uraRows) ? (() => {
            const uraCards = PM.URA_ROW_ORDER.map(rk => {
                const r0 = summary.romaji.uraRows[rk];
                const r2 = summary.romaji.uraMasterRows ? summary.romaji.uraMasterRows[rk] : null;
                const cleared = (r2 && r2.cleared) || (r0 && r0.cleared);
                const tried = (r2 && r2.tested > 0) || (r0 && r0.tested > 0);
                const cls = cleared ? 'cleared' : (tried ? 'tried' : '');
                const mark = cleared ? '💮 できた' : (tried ? 'もうすこし' : 'まだ');
                const shortLbl = (PM.URA_ROW_SHORT_LABELS && PM.URA_ROW_SHORT_LABELS[rk]) || rk;
                return `<div class="kid-ura-card ${cls}"><div class="kid-ura-label">${escapeHtml(shortLbl)}</div><div class="kid-ura-mark">${mark}</div></div>`;
            }).join('');
            const links = [];
            if (uraUnlocked) links.push(`<a href="roman0.html?mode=ura" class="kid-ura-play-link">うらつなぎ →</a>`);
            if (uraPuzzleUnlocked) links.push(`<a href="roman_puzzle.html?mode=ura" class="kid-ura-play-link" style="background:#4F46E5; box-shadow:0 3px 0 #312E81;">うらパズル →</a>`);
            if (uraMasterUnlocked) links.push(`<a href="roman2.html?mode=ura" class="kid-ura-play-link" style="background:#7E22CE; box-shadow:0 3px 0 #3B0764;">うらマスター →</a>`);
            const uraBodyHtml = UIState.kidUraView === 'table'
                ? `
                    <div class="kid-kana-meta kid-kana-meta--ura">
                        <span class="kid-kana-count ${uraKana.allCleared ? 'complete' : ''}">
                            ${uraKana.allCleared ? '👑 58もじ コンプリート！' : `できた ${uraKana.clearedCount} / ${uraKana.totalCount} もじ`}
                        </span>
                        <span class="kid-kana-note">うら（5だんめ）の きろく</span>
                        <span class="kid-kana-style-tag">${romajiStyleLabel}</span>
                    </div>
                    <div class="kid-ura-table-wrap">
                        <div class="kid-ura-subhead">だくおん・はんだくおん（25もじ）</div>
                        <div class="kid-kana-table-scroll">
                            ${renderKidKanaGridHtml(URA_DAKU_GRID, uraKana.kanaMap, romajiStyle, true)}
                        </div>
                        <div class="kid-ura-subhead" style="margin-top:12px;">ちいさい ゃ・ゅ・ょ（33もじ）</div>
                        <div class="kid-kana-table-scroll">
                            ${renderKidKanaGridHtml(URA_YOON_TOP_GRID, uraKana.kanaMap, romajiStyle, true)}
                        </div>
                        <div class="kid-kana-table-scroll" style="margin-top:6px;">
                            ${renderKidKanaGridHtml(URA_YOON_BOT_GRID, uraKana.kanaMap, romajiStyle, true)}
                        </div>
                    </div>
                `
                : `<div class="kid-ura-grid">${uraCards}</div>`;
            return `
                <div class="kid-section kid-ura-section">
                    <div class="kid-ura-head">
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                            <h3 class="kid-section-title" style="margin:0; color:#312E81;">✨ うら（が・ぱ・しゃ）</h3>
                            <div class="kid-view-toggle kid-view-toggle--ura" role="tablist" aria-label="うら ひょうじ きりかえ">
                                <button type="button" class="kid-view-btn ${UIState.kidUraView === 'row' ? 'active' : ''}" role="tab" aria-selected="${String(UIState.kidUraView === 'row')}" onclick="ProgressUI.setKidUraView('row')">グループ</button>
                                <button type="button" class="kid-view-btn ${UIState.kidUraView === 'table' ? 'active' : ''}" role="tab" aria-selected="${String(UIState.kidUraView === 'table')}" onclick="ProgressUI.setKidUraView('table')">ひょう</button>
                            </div>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px;">${links.join('')}</div>
                    </div>
                    ${uraBodyHtml}
                </div>
            `;
        })() : '';

        overlay.innerHTML = `
            <div class="pui-modal" role="dialog" aria-modal="true" aria-label="できたずかん">
                <div class="pui-modal-header kid-theme">
                    <h2 class="pui-modal-title">🏆 できた！ずかん</h2>
                    <button type="button" class="pui-close-btn" onclick="ProgressUI.closeOverlay('kid-zukan-overlay')">とじる</button>
                </div>
                <div class="pui-modal-body">
                    ${overcomeBanner}
                    <div class="kid-section">
                        <h3 class="kid-section-title">🗺️ 8だんの かいだん（${summary.passedCount} / ${summary.totalSteps} クリア）</h3>
                        <div class="kid-roadmap">${roadmapHtml}</div>
                    </div>
                    <div class="kid-section">
                        <h3 class="kid-section-title">🔤 A〜Z できた もじ</h3>
                        <div class="kid-legend">
                            <span><span class="kid-legend-dot" style="background:#DCFCE7;border-color:#4ADE80;"></span>できた</span>
                            <span><span class="kid-legend-dot" style="background:#FEF08A;border-color:#F59E0B;"></span>👍グッド（にがてが できた）</span>
                            <span><span class="kid-legend-dot" style="background:#E0F2FE;border-color:#7DD3FC;"></span>もうすこし</span>
                            <span><span class="kid-legend-dot" style="background:#F8FAFC;border-color:#CBD5E1;"></span>まだ</span>
                        </div>
                        <div class="kid-az-grid">${azHtml}</div>
                    </div>
                    <div class="kid-section">
                        <div class="kid-section-head">
                            <h3 class="kid-section-title" style="margin:0;">⌨️ ローマじ（あ〜わ）</h3>
                            <div class="kid-view-toggle" role="tablist" aria-label="ローマじ ひょうじ きりかえ">
                                <button type="button" class="kid-view-btn ${UIState.kidRomajiView === 'row' ? 'active' : ''}" role="tab" aria-selected="${String(UIState.kidRomajiView === 'row')}" onclick="ProgressUI.setKidRomajiView('row')">ぎょう</button>
                                <button type="button" class="kid-view-btn ${UIState.kidRomajiView === 'table' ? 'active' : ''}" role="tab" aria-selected="${String(UIState.kidRomajiView === 'table')}" onclick="ProgressUI.setKidRomajiView('table')">ひょう</button>
                            </div>
                        </div>
                        ${omoteBodyHtml}
                    </div>
                    ${uraSectionHtml}
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        if (typeof ModalScrollLock !== 'undefined') ModalScrollLock.lock('kid-zukan-overlay');
        if (typeof overlay.querySelectorAll === 'function') {
            overlay.querySelectorAll('.kid-kana-table-scroll').forEach(el => {
                if (el.scrollWidth > el.clientWidth) {
                    el.scrollLeft = el.scrollWidth;
                }
            });
        }
    }

    // ===== おうちの人用モーダル（保護者専用：講師向け情報とは完全分離） =====
    const PARENT_CHEER_BY_GROUP = {
        group1: '音を聞きながら、A〜Zの形と読み方をゆっくり見比べる時期です。「この文字見つけられたね！」と結果より見つけた過程を喜んであげてください。',
        group2: 'キーボードの大文字と、よく目にする小文字をつなぐ練習です。似ている形（bとd、pとqなど）も急がず比べながらで大丈夫です。',
        group3: '「子音＋母音＝ひらがな」というローマ字の組み立てルールを知る時期です。パズル感覚で「か＝KとAなんだね」と一緒に楽しんでみてください。',
        group4: '正しい指づかい（運指）のレッスンへ進む前の準備段階です。速さよりも「キーの場所を楽しく見つけられること」を見守ってあげてください。'
    };

    function getParentStepStatusLabel(ev) {
        if (ev.status === 'perfect') return { text: 'パーフェクト', cls: 'perfect' };
        if (ev.status === 'master') return { text: 'マスター', cls: 'master' };
        if (ev.effectivePassed) return { text: 'クリア', cls: 'passed' };
        if (ev.playCount > 0) return { text: 'とりくみ中', cls: 'playing' };
        return { text: 'これから', cls: 'empty' };
    }

    const PARENT_SHORT_LABELS = {
        group1: '大文字',
        group2: '大小',
        group3: 'ローマ字',
        group4: 'キー位置'
    };

    function getParentGroupIllustration(groupId, size = 40) {
        const s = Number(size) || 40;
        if (groupId === 'group1') {
            return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <rect x="4" y="8" width="26" height="32" rx="7" fill="#E0F2FE" stroke="#0284C7" stroke-width="2.4"/>
                <text x="17" y="30" text-anchor="middle" font-family="'M PLUS Rounded 1c', sans-serif" font-size="20" font-weight="800" fill="#0369A1">A</text>
                <path d="M33 19L37 16V32L33 29H31V19H33Z" fill="#38BDF8" stroke="#0284C7" stroke-width="1.6" stroke-linejoin="round"/>
                <path d="M40.5 19.5C42.5 21.5 42.5 26.5 40.5 28.5" stroke="#0284C7" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M43.8 16.5C46.8 20 46.8 28 43.8 31.5" stroke="#38BDF8" stroke-width="2" stroke-linecap="round"/>
            </svg>`;
        }
        if (groupId === 'group2') {
            return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <rect x="3" y="6" width="21" height="23" rx="6" fill="#DCFCE7" stroke="#16A34A" stroke-width="2.2"/>
                <text x="13.5" y="23" text-anchor="middle" font-family="'M PLUS Rounded 1c', sans-serif" font-size="16" font-weight="800" fill="#15803D">A</text>
                <rect x="24" y="19" width="21" height="23" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="2.2"/>
                <text x="34.5" y="36" text-anchor="middle" font-family="'M PLUS Rounded 1c', sans-serif" font-size="16" font-weight="800" fill="#B45309">a</text>
                <path d="M27 11H35V16" stroke="#16A34A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M32 13.5L35 16.5L38 13.5" stroke="#16A34A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M21 37H13V32" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M10 34.5L13 31.5L16 34.5" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`;
        }
        if (groupId === 'group3') {
            return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <rect x="3" y="6" width="17" height="16" rx="4.5" fill="#FEF3C7" stroke="#D97706" stroke-width="2"/>
                <text x="11.5" y="18.5" text-anchor="middle" font-family="'M PLUS Rounded 1c', sans-serif" font-size="12" font-weight="800" fill="#92400E">K</text>
                <path d="M22.2 14H25.8M24 12.2V15.8" stroke="#64748B" stroke-width="2" stroke-linecap="round"/>
                <rect x="28" y="6" width="17" height="16" rx="4.5" fill="#DCFCE7" stroke="#16A34A" stroke-width="2"/>
                <text x="36.5" y="18.5" text-anchor="middle" font-family="'M PLUS Rounded 1c', sans-serif" font-size="12" font-weight="800" fill="#166534">A</text>
                <path d="M24 23.5V27" stroke="#64748B" stroke-width="2" stroke-linecap="round"/>
                <rect x="10" y="28" width="28" height="15" rx="5.5" fill="#FFEDD5" stroke="#EA580C" stroke-width="2.2"/>
                <text x="24" y="39.5" text-anchor="middle" font-family="'M PLUS Rounded 1c', sans-serif" font-size="12" font-weight="800" fill="#9A3412">か</text>
            </svg>`;
        }
        return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <rect x="3" y="10" width="42" height="28" rx="6" fill="#F1F5F9" stroke="#475569" stroke-width="2.2"/>
            <rect x="7" y="15" width="6.5" height="6" rx="1.6" fill="#38BDF8"/>
            <rect x="15.5" y="15" width="6.5" height="6" rx="1.6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>
            <rect x="24" y="15" width="6.5" height="6" rx="1.6" fill="#A78BFA"/>
            <rect x="32.5" y="15" width="8.5" height="6" rx="1.6" fill="#FBBF24"/>
            <rect x="7" y="23" width="6.5" height="6" rx="1.6" fill="#FB7185"/>
            <rect x="15.5" y="23" width="6.5" height="6" rx="1.6" fill="#4ADE80"/>
            <rect x="24" y="23" width="6.5" height="6" rx="1.6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>
            <rect x="32.5" y="23" width="8.5" height="6" rx="1.6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>
            <rect x="12" y="31" width="24" height="4" rx="2" fill="#CBD5E1"/>
        </svg>`;
    }

    function openParentModal() {
        const PM = getPM();
        if (!PM) return;
        closeOverlay('parent-overview-overlay');

        const summary = PM.getSupporterSummary();
        const groups = Array.isArray(summary.groups) ? summary.groups : [];
        const currentGroup = groups.find(g => g.isCurrent) || groups[groups.length - 1] || null;
        const isAllDone = summary.passedCount === summary.totalSteps;
        const nameText = summary.profileName ? `${escapeHtml(summary.profileName)} さん` : 'お子さま';
        const minsText = formatDuration(summary.totalDurationSec);

        // 横4段階ステッパー（イラスト付き）
        const stepperHtml = groups.map((g, idx) => {
            const stateCls = g.isCompleted ? 'completed' : (g.isCurrent ? 'current' : 'upcoming');
            const badgeText = g.isCompleted ? '✓' : String(g.index);
            const shortLabel = PARENT_SHORT_LABELS[g.id] || g.title;
            const connectorHtml = idx < groups.length - 1
                ? `<span class="parent-step-line ${g.isCompleted ? 'completed' : ''}" aria-hidden="true"></span>`
                : '';
            return `
                <div class="parent-step-node ${stateCls}">
                    <span class="parent-step-illus-wrap">
                        ${getParentGroupIllustration(g.id, 38)}
                        <span class="parent-step-badge-dot" aria-hidden="true">${badgeText}</span>
                    </span>
                    <span class="parent-step-label">${escapeHtml(shortLabel)}</span>
                    ${g.isCurrent ? '<span class="parent-now-tag">いまここ</span>' : ''}
                </div>
                ${connectorHtml}
            `;
        }).join('');

        // 左カラム：いまの現在地と成長（1〜2文）
        const currentLead = isAllDone
            ? 'すべての準備ステップをクリアしました！'
            : (currentGroup
                ? `いまは <strong>STEP ${currentGroup.index}「${escapeHtml(currentGroup.title)}」</strong> にとりくみ中です。`
                : 'まなびのスタート準備中です。');

        let growthLine = '';
        if (summary.alphabet && summary.alphabet.overcomeList.length > 0) {
            const chars = summary.alphabet.overcomeList.slice(0, 5).map(l => escapeHtml(l.char)).join('・');
            growthLine = `以前まよっていた文字「${chars}」が、今は続けてできるようになっています。`;
        } else if (summary.masterCount > 0) {
            growthLine = `${summary.masterCount}つのステップで「マスター」の力を身につけています。`;
        } else if (summary.passedCount > 0) {
            growthLine = `${summary.totalSteps}つの準備ステップのうち、${summary.passedCount}つをクリアしています。`;
        } else {
            growthLine = 'これから短いセットで楽しくスタートしていきます。';
        }

        // 右カラム：これから ＆ 見守りポイント（各1文）
        const nextPreviewText = isAllDone
            ? 'この先の本格的なタイピングレッスンへ、自信をもって進めます。'
            : (currentGroup ? currentGroup.parentNextPreview : '');
        const cheerText = isAllDone
            ? 'おうちでは「できたこと」をたくさん褒めてあげてください。'
            : (currentGroup ? (PARENT_CHEER_BY_GROUP[currentGroup.id] || '') : '');

        // 4段階アコーディオン（現在地だけ初期展開・8ステップ一覧を統合）
        const accordionsHtml = groups.map(g => {
            const stateCls = g.isCompleted ? 'completed' : (g.isCurrent ? 'current' : 'upcoming');
            const stateLabel = g.isCompleted ? '✓ かんりょう' : (g.isCurrent ? '🚩 とりくみ中' : 'これから');
            const stepRows = g.evaluations.map(ev => {
                const st = getParentStepStatusLabel(ev);
                const extra = (!ev.effectivePassed && ev.remainingLettersCount !== null && ev.playCount > 0)
                    ? `（あと${ev.remainingLettersCount}もじ）`
                    : '';
                return `
                    <div class="parent-step-row">
                        <div class="parent-step-row-main">
                            <div class="parent-step-row-title">${ev.step.number}だんめ ${escapeHtml(ev.step.title)}</div>
                            <div class="parent-step-row-skill">${escapeHtml(ev.step.parentSkill || '')}</div>
                        </div>
                        <span class="parent-skill-badge ${st.cls}">${st.text}${extra}</span>
                    </div>
                `;
            }).join('');

            return `
                <details class="parent-accordion ${stateCls}"${g.isCurrent ? ' open' : ''}>
                    <summary class="parent-accordion-head">
                        <span class="parent-accordion-left">
                            <span class="parent-group-num">STEP ${g.index}</span>
                            <span class="parent-accordion-title">${escapeHtml(g.title)}</span>
                        </span>
                        <span class="parent-accordion-right">
                            <span class="parent-group-badge ${stateCls}">${stateLabel}</span>
                            <span class="parent-accordion-caret" aria-hidden="true">▾</span>
                        </span>
                    </summary>
                    <div class="parent-accordion-body">
                        <div class="parent-accordion-goal-row">
                            <span class="parent-accordion-illus">${getParentGroupIllustration(g.id, 34)}</span>
                            <p class="parent-accordion-goal">${escapeHtml(g.parentGoal)}</p>
                        </div>
                        <div class="parent-step-list">${stepRows}</div>
                    </div>
                </details>
            `;
        }).join('');

        const overlay = document.createElement('div');
        overlay.id = 'parent-overview-overlay';
        overlay.className = 'pui-overlay';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeOverlay('parent-overview-overlay');
        });
        const parentUraParts = [];
        if (summary.uraEvaluation && summary.uraEvaluation.playCount > 0) {
            parentUraParts.push(`「うら・ローマじ つなぎ」（${summary.uraEvaluation.clearedGroupsCount}/8グループ達成）`);
        }
        if (summary.uraPuzzleEvaluation && summary.uraPuzzleEvaluation.playCount > 0) {
            parentUraParts.push('「うら・もじあつめ パズル」');
        }
        if (summary.uraMasterEvaluation && summary.uraMasterEvaluation.playCount > 0) {
            parentUraParts.push(`「うら・ローマじ マスター」（${summary.uraMasterEvaluation.clearedGroupsCount}/8グループ達成）`);
        }
        const parentUraNoteHtml = parentUraParts.length > 0
            ? `<p class="parent-ura-note">✨ 50音に加えて、発展ステップ${parentUraParts.join('・')}にも挑戦しています。</p>`
            : '';

        overlay.innerHTML = `
            <div class="pui-modal" role="dialog" aria-modal="true" aria-label="おうちの人向け まなびのながれ">
                <div class="pui-modal-header parent-theme">
                    <h2 class="pui-modal-title">👨‍👩‍👧 おうちの人へ</h2>
                    <button type="button" class="pui-close-btn" onclick="ProgressUI.closeOverlay('parent-overview-overlay')">とじる</button>
                </div>
                <div class="pui-modal-body">
                    <div class="parent-top-meta">
                        <span class="parent-top-name">${nameText} のまなび</span>
                        <span class="parent-top-stats">クリア <strong>${summary.passedCount}/${summary.totalSteps}</strong> ・ ${summary.totalPlays}回 ・ ${minsText}</span>
                    </div>

                    <div class="parent-stepper" role="list" aria-label="4つのまなびステップの現在地">
                        ${stepperHtml}
                    </div>
                    <p class="parent-purpose-note">タイピング（運指）レッスンの前に、アルファベットからキー位置へ楽しく慣れる4段階です。</p>

                    <div class="parent-summary-grid">
                        <div class="parent-summary-col growth">
                            <div class="parent-summary-label">🌱 いまの現在地と成長</div>
                            <p class="parent-summary-main">${currentLead}</p>
                            <p class="parent-summary-sub">${growthLine}</p>
                            ${parentUraNoteHtml}
                        </div>
                        <div class="parent-summary-col next">
                            <div class="parent-summary-label">✨ これから ＆ 見守りポイント</div>
                            <p class="parent-summary-main">${escapeHtml(nextPreviewText)}</p>
                            <p class="parent-summary-sub">${escapeHtml(cheerText)}</p>
                        </div>
                    </div>

                    <section class="parent-section">
                        <h3 class="parent-section-title">4つのステップの くわしい流れ</h3>
                        <div class="parent-accordion-list">${accordionsHtml}</div>
                    </section>

                    <div class="parent-footer-actions">
                        <button type="button" class="parent-print-btn" onclick="ProgressUI.printReport('parent')">🖨️ おうち用 ふりかえりシートを印刷</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);
        if (typeof ModalScrollLock !== 'undefined') ModalScrollLock.lock('parent-overview-overlay');
    }

    // ===== せんせい用ダッシュボード（5タブ） =====
    function openSupporterDashboard(initialTab) {
        if (initialTab) UIState.supporterTab = initialTab;
        let overlay = document.getElementById('supporter-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'supporter-overlay';
            overlay.className = 'pui-overlay';
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeOverlay('supporter-overlay');
            });
            document.body.appendChild(overlay);
            if (typeof ModalScrollLock !== 'undefined') ModalScrollLock.lock('supporter-overlay');
        }
        renderSupporterDashboard();
    }

    function renderSupporterDashboard() {
        const PM = getPM();
        const overlay = document.getElementById('supporter-overlay');
        if (!overlay || !PM) return;

        const data = PM.load();
        const summary = PM.getSupporterSummary(data);

        const tabs = [
            { id: 'overview', label: '全体進捗・合格判定' },
            { id: 'analysis', label: '苦手・つまずき分析' },
            { id: 'history', label: 'プレイ履歴' },
            { id: 'compare', label: '🧪 テストデータ比較' },
            { id: 'data', label: '印刷・データ管理' }
        ];

        let tabBody = '';
        if (UIState.supporterTab === 'overview') tabBody = renderOverviewTab(summary);
        else if (UIState.supporterTab === 'analysis') tabBody = renderAnalysisTab(data, summary);
        else if (UIState.supporterTab === 'history') tabBody = renderHistoryTab(data);
        else if (UIState.supporterTab === 'compare') tabBody = renderCompareTab(data);
        else tabBody = renderDataTab(summary);

        const sampleBadge = data.samplePresetId
            ? `<span class="step-badge step-badge-recommended" style="margin-left:6px;">テスト表示中：${escapeHtml(summary.profileName || data.samplePresetId)}</span>`
            : '';

        overlay.innerHTML = `
            <div class="pui-modal pui-modal-wide" role="dialog" aria-modal="true" aria-label="せんせい用ダッシュボード">
                <div class="pui-modal-header">
                    <div>
                        <h2 class="pui-modal-title">👨‍🏫 せんせい用 ダッシュボード ${sampleBadge}</h2>
                        <div style="font-size:12px; font-weight:700; color:#64748B; margin-top:2px;">
                            進捗管理・ステップ開放・合格判定・つまずき分析・5パターンテストデータ比較
                        </div>
                    </div>
                    <button type="button" class="pui-close-btn" onclick="ProgressUI.closeOverlay('supporter-overlay')">とじる</button>
                </div>
                <div class="sup-tabs">
                    ${tabs.map(t => `
                        <button type="button" class="sup-tab-btn ${UIState.supporterTab === t.id ? 'active' : ''}"
                            onclick="ProgressUI.switchSupporterTab('${t.id}')">${t.label}</button>
                    `).join('')}
                </div>
                <div class="pui-modal-body">${tabBody}</div>
            </div>
        `;
    }

    function renderOverviewTab(summary) {
        const mode = summary.advancementMode;
        const unlockMode = summary.unlockMode || 'grouped';
        const readingScript = (typeof AlphabetReading !== 'undefined') ? AlphabetReading.getScript() : 'katakana';
        const groups = Array.isArray(summary.groups) ? summary.groups : [];

        // 1. 30秒ブリーフィング帯の要点（褒め・フォロー・次）
        const praiseText = (summary.alphabet && summary.alphabet.overcomeList.length > 0)
            ? `克服・定着：${summary.alphabet.overcomeList.slice(0, 5).map(l => escapeHtml(l.char)).join('・')}`
            : (summary.passedCount > 0 ? `${summary.passedCount} / ${summary.totalSteps} ステップ合格` : 'まだ記録なし');

        let focusText = '目立つ混同・弱点なし';
        if (summary.alphabet && summary.alphabet.confusionAlerts.length > 0) {
            focusText = `混同注意：${summary.alphabet.confusionAlerts.slice(0, 2).map(p => escapeHtml(p.pair)).join('、')}`;
        } else if (summary.alphabet && summary.alphabet.weakList.length > 0) {
            focusText = `いま苦手：${summary.alphabet.weakList.slice(0, 4).map(l => escapeHtml(l.char)).join('・')}`;
        } else if (summary.romaji && summary.romaji.vowels) {
            const wv = summary.romaji.vowels.filter(v => v.total >= 5 && v.accuracy !== null && v.accuracy < 80);
            if (wv.length > 0) {
                focusText = `母音確認：${wv.map(v => `${v.key}(${v.accuracy}%)`).join('・')}`;
            }
        }

        let nextText = '全8だんクリア済み';
        if (summary.recommendedStep) {
            const recEv = summary.evaluations.find(e => e.stepId === summary.recommendedStep.id);
            const rem = (recEv && recEv.remainingLettersCount !== null && !recEv.effectivePassed)
                ? `（残り${recEv.remainingLettersCount}文字）`
                : '';
            nextText = `${summary.recommendedStep.number}だんめ ${escapeHtml(summary.recommendedStep.title)}${rem}`;
        }

        // 2. 折りたたみ設定パネル
        const settingsPanelHtml = UIState.settingsOpen ? `
            <div class="sup-control-panel">
                <div class="sup-control-item">
                    <span class="sup-control-label">ステップ進行</span>
                    <div class="sup-mode-group">
                        <button type="button" class="sup-mode-btn ${unlockMode === 'grouped' ? 'active' : ''}"
                            onclick="ProgressUI.setUnlockMode('grouped')">🔒 順番に開放（グループ順）</button>
                        <button type="button" class="sup-mode-btn ${unlockMode === 'free' ? 'active' : ''}"
                            onclick="ProgressUI.setUnlockMode('free')">🔓 ぜんぶ開放（フリー）</button>
                    </div>
                </div>
                <div class="sup-control-item">
                    <span class="sup-control-label">合格判定方式</span>
                    <div class="sup-mode-group">
                        <button type="button" class="sup-mode-btn ${mode === 'auto' ? 'active' : ''}"
                            onclick="ProgressUI.setAdvancementMode('auto')">🤖 アプリ自動判定</button>
                        <button type="button" class="sup-mode-btn ${mode === 'manual' ? 'active' : ''}"
                            onclick="ProgressUI.setAdvancementMode('manual')">💮 補助者スタンプ</button>
                    </div>
                </div>
                <div class="sup-control-item">
                    <span class="sup-control-label">アルファベットのよみ表記</span>
                    <div class="sup-mode-group">
                        <button type="button" class="sup-mode-btn ${readingScript === 'katakana' ? 'active' : ''}"
                            onclick="ProgressUI.setAlphabetReadingScript('katakana')">カタカナ（基本）</button>
                        <button type="button" class="sup-mode-btn ${readingScript === 'hiragana' ? 'active' : ''}"
                            onclick="ProgressUI.setAlphabetReadingScript('hiragana')">ひらがな（未習得向け）</button>
                    </div>
                </div>
                <div class="sup-control-item">
                    <label for="sup-profile-name" class="sup-control-label">表示名</label>
                    <input id="sup-profile-name" type="text" class="sup-input" style="width:180px;"
                        value="${escapeHtml(summary.profileName)}" placeholder="例: たろう"
                        onchange="ProgressUI.saveProfileName(this.value)">
                </div>
            </div>
        ` : '';

        // 3. 判定基準ドロワー
        const uraEv = summary.uraEvaluation || null;
        const uraPuzzleEv = summary.uraPuzzleEvaluation || null;
        const uraMasterEv = summary.uraMasterEvaluation || null;
        const extraEvals = [uraEv, uraPuzzleEv, uraMasterEv].filter(Boolean);
        const criteriaRows = summary.evaluations.concat(extraEvals);
        const criteriaPanelHtml = UIState.criteriaOpen ? `
            <div class="sup-criteria-panel">
                <table class="sup-criteria-table">
                    <thead>
                        <tr><th>ステップ</th><th>合格基準（★2＝次へOK）</th><th>マスター基準（★3）</th></tr>
                    </thead>
                    <tbody>
                        ${criteriaRows.map(ev => `
                            <tr>
                                <td style="font-weight:800; white-space:nowrap;">${ev.isExtra ? 'EX ' : `${ev.step.number}だんめ `}${escapeHtml(ev.step.title)}</td>
                                <td>${escapeHtml(ev.step.passHintAdult)}</td>
                                <td>${escapeHtml(ev.step.masterHintAdult || '-')}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        ` : '';

        // 4. 6列 × 4グループ区切りの進捗テーブル（＋EX隠し発展行）
        const renderStepRow = (ev) => {
            const isExtra = Boolean(ev.isExtra);
            const unlockInfo = ev.unlockInfo || { unlocked: true, reason: 'initial', manualUnlocked: false, autoUnlocked: false };
            let unlockCellHtml = '';
            if (isExtra) {
                if (unlockInfo.autoUnlocked) {
                    const autoTip = ev.stepId === 'roman2_ura'
                        ? '8だんめクリアで自動開放'
                        : (ev.stepId === 'roman_puzzle_ura'
                            ? 'EXつなぎ1回プレイで自動開放'
                            : '5だんめ全10行または8だんめクリアで自動開放');
                    unlockCellHtml = `<span class="sup-unlock-plain ok" title="${autoTip}">自動</span>`;
                } else {
                    const unlockTip = unlockInfo.manualUnlocked ? 'クリックで非表示（ロック）に戻す' : 'クリックで個別開放する';
                    unlockCellHtml = `
                        <button type="button" class="sup-unlock-btn ${unlockInfo.manualUnlocked ? 'on' : ''}"
                            title="${unlockTip}"
                            onclick="ProgressUI.toggleManualUnlock('${ev.stepId}', ${!unlockInfo.manualUnlocked})">
                            ${unlockInfo.manualUnlocked ? '🔓 手動' : '🔒 開く'}
                        </button>
                    `;
                }
            } else if (unlockInfo.reason === 'free' || unlockInfo.reason === 'initial') {
                unlockCellHtml = '<span class="sup-unlock-plain muted" title="最初から開放">常時</span>';
            } else if (unlockInfo.reason === 'group_cleared' || unlockInfo.reason === 'passed') {
                unlockCellHtml = '<span class="sup-unlock-plain ok" title="前グループ合格で自動開放">自動</span>';
            } else {
                const unlockTip = unlockInfo.manualUnlocked ? 'クリックでロックに戻す' : 'クリックで個別開放する';
                unlockCellHtml = `
                    <button type="button" class="sup-unlock-btn ${unlockInfo.manualUnlocked ? 'on' : ''}"
                        title="${unlockTip}"
                        onclick="ProgressUI.toggleManualUnlock('${ev.stepId}', ${!unlockInfo.manualUnlocked})">
                        ${unlockInfo.manualUnlocked ? '🔓 手動' : '🔒 開く'}
                    </button>
                `;
            }

            const passText = ev.effectivePassed
                ? (ev.status === 'perfect'
                    ? '<span class="step-badge step-badge-perfect">👑 パーフェクト</span>'
                    : (ev.status === 'master'
                        ? '<span class="step-badge step-badge-master">🏅 マスター</span>'
                        : (mode === 'manual'
                            ? '<span class="step-badge step-badge-stamp">💮 合格</span>'
                            : '<span class="step-badge step-badge-passed">✓ 合格</span>')))
                : (ev.playCount > 0
                    ? '<span class="step-badge step-badge-playing">練習中</span>'
                    : '<span class="step-badge step-badge-empty">未挑戦</span>');

            const latestText = ev.latestSession ? `${ev.latestSession.accuracy}%` : '-';
            const bestText = ev.playCount > 0
                ? (ev.bestAccuracy > 0 ? `${ev.bestAccuracy}%` : '旧記録')
                : '-';
            const extraParts = [];
            if (ev.remainingLettersCount !== null && !ev.effectivePassed) {
                extraParts.push(`残り${ev.remainingLettersCount}文字`);
            }
            if (ev.stepId === 'roman2' && ev.rowMap) {
                extraParts.push(`クリア行 ${ev.clearedRowsCount}/10`);
            }
            if (isExtra && ev.stepId !== 'roman_puzzle_ura') {
                extraParts.push(`クリア ${ev.clearedGroupsCount}/8グループ`);
            }
            const extraInfo = extraParts.length > 0
                ? `<div class="sup-step-sub">${extraParts.join(' ／ ')}</div>`
                : '';

            const criteriaTip = `合格: ${ev.step.passHintAdult}${ev.step.masterHintAdult ? ' / マスター: ' + ev.step.masterHintAdult : ''}`;
            const recordHtml = ev.playCount > 0
                ? `<div class="sup-rec-top"><strong>${ev.playCount}回</strong>${ev.noMissCount > 0 ? `<span class="sup-rec-nomiss">ノーミス${ev.noMissCount}</span>` : ''}</div>
                   <div class="sup-rec-sub">直近 ${latestText} ・ 最高 ${bestText} ・ ${formatDateShort(ev.lastPlayedAt)}</div>`
                : '<span class="sup-rec-sub">-</span>';
            const stepLabel = isExtra ? `EX ${escapeHtml(ev.step.title)}` : `${ev.step.number}だんめ ${escapeHtml(ev.step.title)}`;

            return `
                <tr>
                    <td title="${escapeHtml(criteriaTip)}">
                        <div class="sup-step-name">${stepLabel}</div>
                        ${extraInfo}
                    </td>
                    <td>
                        <div class="sup-status-stack">
                            ${passText}
                            ${renderStarsHtml(ev.autoStars)}
                        </div>
                    </td>
                    <td>${recordHtml}</td>
                    <td>${unlockCellHtml}</td>
                    <td>
                        <button type="button" class="sup-stamp-btn ${ev.manualPassed ? 'on' : ''}"
                            title="${ev.manualPassed ? 'クリックでスタンプを外す' : 'クリックで合格スタンプを押す'}"
                            onclick="ProgressUI.toggleManualPass('${ev.stepId}', ${!ev.manualPassed})">
                            ${ev.manualPassed ? '💮 済' : '＋ 押す'}
                        </button>
                    </td>
                    <td>
                        <input type="text" class="sup-memo-input" value="${escapeHtml(ev.memo)}"
                            placeholder="メモを入力..."
                            onchange="ProgressUI.saveStepMemo('${ev.stepId}', this.value)">
                    </td>
                </tr>
            `;
        };

        const exUnlockedCount = extraEvals.filter(ev => ev.unlockInfo && ev.unlockInfo.unlocked).length;
        const uraGroupRowHtml = extraEvals.length > 0 ? `
            <tr class="sup-group-row sup-group-row--ura">
                <td colspan="6">
                    <div class="sup-group-row-inner">
                        <span>EX：隠し発展ステップ（50音クリアで自動開放）</span>
                        <span class="sup-group-row-count">${exUnlockedCount} / ${extraEvals.length} 開放済み</span>
                    </div>
                </td>
            </tr>
            ${extraEvals.map(renderStepRow).join('')}
        ` : '';

        const tableBodyHtml = (groups.length > 0
            ? groups.map(g => `
                <tr class="sup-group-row">
                    <td colspan="6">
                        <div class="sup-group-row-inner">
                            <span>STEP ${g.index}：${escapeHtml(g.title)}</span>
                            <span class="sup-group-row-count">${g.completedCount} / ${g.totalCount} 合格</span>
                        </div>
                    </td>
                </tr>
                ${g.evaluations.map(renderStepRow).join('')}
            `).join('')
            : summary.evaluations.map(renderStepRow).join('')) + uraGroupRowHtml;

        return `
            <div class="sup-briefing">
                <div class="sup-kpi-strip">
                    <span>合格 <strong>${summary.passedCount}/${summary.totalSteps}</strong></span>
                    <span>マスター <strong>${summary.masterCount}</strong></span>
                    <span>パーフェクト <strong>${summary.perfectCount}</strong></span>
                    <span>プレイ <strong>${summary.totalPlays}回</strong>（きょう${summary.todayPlays}）</span>
                    <span>累計 <strong>${formatDuration(summary.totalDurationSec)}</strong></span>
                </div>
                <div class="sup-briefing-points">
                    <span class="sup-briefing-item praise">👏 ${praiseText}</span>
                    <span class="sup-briefing-item focus">🔍 ${focusText}</span>
                    <span class="sup-briefing-item next">👉 次：${nextText}</span>
                    <button type="button" class="sup-briefing-link" onclick="ProgressUI.switchSupporterTab('analysis')">分析タブでくわしく →</button>
                </div>
            </div>

            <div class="sup-toolbar-row">
                <div class="sup-toolbar-summary">
                    設定：${unlockMode === 'free' ? 'ぜんぶ開放' : 'グループ順開放'} ／ ${mode === 'manual' ? '補助者スタンプ判定' : '自動判定'} ／ ${readingScript === 'hiragana' ? 'ひらがな' : 'カタカナ'}${summary.profileName ? ` ／ ${escapeHtml(summary.profileName)}` : ''}
                </div>
                <div class="sup-toolbar-actions">
                    <button type="button" class="sup-tool-btn ${UIState.settingsOpen ? 'active' : ''}"
                        onclick="ProgressUI.toggleSupporterSettings()">⚙️ 設定をかえる</button>
                    <button type="button" class="sup-tool-btn ${UIState.criteriaOpen ? 'active' : ''}"
                        onclick="ProgressUI.toggleCriteriaRef()">📋 判定基準</button>
                </div>
            </div>
            ${settingsPanelHtml}
            ${criteriaPanelHtml}

            <div class="sup-table-wrap">
                <table class="sup-table">
                    <thead>
                        <tr>
                            <th>ステップ</th><th>判定・★</th><th>記録</th><th>開放</th><th>合格スタンプ</th><th>指導メモ</th>
                        </tr>
                    </thead>
                    <tbody>${tableBodyHtml}</tbody>
                </table>
            </div>
        `;
    }

    function renderAnalysisTab(data, summary) {
        const PM = getPM();
        const alpha = PM.getAlphabetAnalytics(data, UIState.alphaFilter);
        const romaji = summary.romaji;

        const adviceHtml = summary.adviceList.map(a => `
            <div class="sup-advice-item ${a.type}">
                <strong>${a.type === 'praise' ? '👏 ' : a.type === 'focus' ? '🔍 ' : '💡 '}${escapeHtml(a.title)}</strong>
                ${escapeHtml(a.text)}
            </div>
        `).join('');

        const alphaFilters = [
            { id: 'all', label: '1〜4だん ぜんぶ' },
            { id: 'abc_b', label: '1' },
            { id: 'abc_read', label: '2' },
            { id: 'abc_s', label: '3' },
            { id: 'abc_upper', label: '4' }
        ];

        const heatmapHtml = PM.ALPHABET.map(ch => {
            const l = alpha.letters[ch];
            const cls = l.status === 'untested' ? '' : l.status;
            const meta = l.status === 'weak'
                ? `ミス${l.recentMistakes}`
                : (l.status === 'overcome'
                    ? (l.consecutiveNoMiss >= 2 ? '定着' : '克服!')
                    : (l.status === 'mastered' ? 'OK' : '-'));
            return `
                <div class="sup-hm-cell ${cls}" title="${ch}: 累計出題${l.totalTested} / 累計ミス${l.totalMistakes} / 連続ノーミス${l.consecutiveNoMiss}回">
                    <div class="sup-hm-char">${ch}</div>
                    <div class="sup-hm-meta">${meta}</div>
                </div>
            `;
        }).join('');

        const confusionHtml = alpha.confusionAlerts.length > 0
            ? `<div class="sup-pill-row"><span style="font-size:12px; font-weight:800; color:#9A3412;">混同注意ペア:</span>${alpha.confusionAlerts.map(p => `<span class="sup-pill sup-pill-pair">⚠️ ${escapeHtml(p.pair)}</span>`).join('')}</div>`
            : '';

        const weakAlphaHtml = alpha.weakList.length > 0
            ? `<div class="sup-pill-row"><span style="font-size:12px; font-weight:800; color:#991B1B;">いま苦手:</span>${alpha.weakList.slice(0, 10).map(l => `<span class="sup-pill sup-pill-weak">${l.char}（直近ミス${l.recentMistakes}）</span>`).join('')}</div>`
            : '<div style="font-size:12px; color:#64748B; margin-top:6px;">直近でミスが目立つアルファベットはありません。</div>';

        const overcomeAlphaHtml = alpha.overcomeList.length > 0
            ? `<div class="sup-pill-row"><span style="font-size:12px; font-weight:800; color:#854D0E;">克服済み:</span>${alpha.overcomeList.slice(0, 10).map(l => `<span class="sup-pill sup-pill-overcome">✨ ${l.char}（過去ミス${l.totalMistakes}→連続${l.consecutiveNoMiss}回OK）</span>`).join('')}</div>`
            : '';

        const vowelHtml = romaji.vowels.map(v => {
            const pct = v.accuracy !== null ? v.accuracy : 0;
            const barCls = pct < 70 ? 'low' : (pct < 85 ? 'mid' : '');
            return `
                <div class="sup-vowel-box">
                    <div class="sup-vowel-key">${v.key}</div>
                    <div class="sup-vowel-pct">${v.total > 0 ? `${pct}%` : '-'}</div>
                    <div class="sup-vowel-bar-bg"><div class="sup-vowel-bar-fill ${barCls}" style="width:${v.total > 0 ? pct : 0}%"></div></div>
                    <div style="font-size:11px; color:#64748B; font-weight:700;">${v.total > 0 ? `${v.total}回 / ミス${v.misses}` : '未挑戦'}</div>
                </div>
            `;
        }).join('');

        const rowTableHtml = PM.ROW_ORDER.map(rk => {
            const r5 = romaji.step5Rows[rk];
            const r8 = romaji.step8Rows[rk];
            const fmt = (r) => r.tested > 0 || r.cleared
                ? `${r.cleared ? '<span class="step-badge step-badge-passed">クリア</span> ' : ''}${r.accuracy !== null ? `${r.accuracy}%` : '-'} <span style="color:#64748B;">(${r.tested}問 / ミス${r.misses})</span>`
                : '<span style="color:#94A3B8;">未挑戦</span>';
            return `<tr><td style="font-weight:800;">${PM.ROW_LABELS[rk]}</td><td>${fmt(r5)}</td><td>${fmt(r8)}</td></tr>`;
        }).join('');

        const puzzleSummaryHtml = romaji.puzzle.sessionCount > 0
            ? `<div style="font-size:13px; color:#334155; background:#FFF7ED; border:1px solid #FED7AA; border-radius:12px; padding:10px 12px; margin-bottom:12px;">
                <strong>🧩 6だんめ もじあつめ パズル：</strong>プレイ ${romaji.puzzle.sessionCount}回 / 最短ゴール ${romaji.puzzle.shortestTotal}回 /
                ジャンル: ${romaji.puzzle.genres.map(g => PM.GENRE_LABELS[g] || g).join('・') || '-'}
                ${romaji.puzzle.topMisses.length > 0 ? `<div class="sup-pill-row"><span style="font-size:12px; font-weight:800; color:#9A3412;">迷った単語:</span>${romaji.puzzle.topMisses.map(m => `<span class="sup-pill sup-pill-weak">${escapeHtml(m.word)} ×${m.count}</span>`).join('')}</div>` : '<div style="font-size:12px; color:#166534; font-weight:700; margin-top:4px;">つづりミスなし！</div>'}
               </div>`
            : '';

        const topMissHtml = romaji.topMisses.length > 0
            ? `<div class="sup-pill-row">${romaji.topMisses.map(m => `<span class="sup-pill sup-pill-weak">${escapeHtml(m.key)} ×${m.count}</span>`).join('')}</div>`
            : '<div style="font-size:12px; color:#64748B;">直近のローマ字ミスデータはまだありません。</div>';

        const hasAnyUraActivity = Boolean(
            (summary.uraUnlockInfo && summary.uraUnlockInfo.unlocked) ||
            (summary.uraMasterUnlockInfo && summary.uraMasterUnlockInfo.unlocked) ||
            romaji.uraSessionCount > 0 ||
            romaji.uraMasterSessionCount > 0
        );
        const uraAnalysisHtml = hasAnyUraActivity && romaji.uraRows
            ? (() => {
                const fmtUra = (r) => r && (r.tested > 0 || r.cleared)
                    ? `${r.cleared ? '<span class="step-badge step-badge-passed">クリア</span> ' : ''}${r.accuracy !== null ? `${r.accuracy}%` : '-'} <span style="color:#64748B;">(${r.tested}問 / ミス${r.misses})</span>`
                    : '<span style="color:#94A3B8;">未挑戦</span>';
                const uraRowsHtml = PM.URA_ROW_ORDER.map(rk => {
                    const r0 = romaji.uraRows[rk];
                    const r2 = romaji.uraMasterRows ? romaji.uraMasterRows[rk] : null;
                    return `<tr><td style="font-weight:800;">${escapeHtml(PM.URA_ROW_LABELS[rk])}</td><td>${fmtUra(r0)}</td><td>${fmtUra(r2)}</td></tr>`;
                }).join('');
                const uraMissHtml = romaji.uraTopMisses && romaji.uraTopMisses.length > 0
                    ? `<div class="sup-pill-row">${romaji.uraTopMisses.map(m => `<span class="sup-pill sup-pill-weak">${escapeHtml(m.key)} ×${m.count}</span>`).join('')}</div>`
                    : '<div style="font-size:12px; color:#64748B;">直近のミスデータはありません。</div>';
                const uraMasterMissHtml = romaji.uraMasterTopMisses && romaji.uraMasterTopMisses.length > 0
                    ? `<div class="sup-pill-row">${romaji.uraMasterTopMisses.map(m => `<span class="sup-pill sup-pill-weak">${escapeHtml(m.key)} ×${m.count}</span>`).join('')}</div>`
                    : '<div style="font-size:12px; color:#64748B;">直近のミスデータはありません。</div>';
                return `
                    <div class="sup-card" style="border-color:#C4B5FD; background:#F5F3FF;">
                        <h3 class="sup-card-title">✨ EX うら・ローマじ（濁音・半濁音・拗音）8グループ達成度</h3>
                        <div class="sup-table-wrap">
                            <table class="sup-table" style="min-width:460px;">
                                <thead><tr><th>グループ</th><th>EX うら・つなぎ</th><th>EX うら・マスター</th></tr></thead>
                                <tbody>${uraRowsHtml}</tbody>
                            </table>
                        </div>
                        <div style="font-size:12px; font-weight:800; color:#312E81; margin:12px 0 4px 0;">直近のミス（EX うら・つなぎ）</div>
                        ${uraMissHtml}
                        <div style="font-size:12px; font-weight:800; color:#312E81; margin:10px 0 4px 0;">直近のミス（EX うら・マスター）</div>
                        ${uraMasterMissHtml}
                    </div>
                `;
            })()
            : '';

        return `
            <div class="sup-card">
                <h3 class="sup-card-title">💡 指導のヒント・声かけポイント</h3>
                <div class="sup-advice-list">${adviceHtml}</div>
            </div>
            <div class="sup-card">
                <h3 class="sup-card-title">
                    <span>🔤 1〜4だん アルファベット26文字マップ</span>
                    <div style="display:flex; flex-wrap:wrap; gap:4px;">
                        ${alphaFilters.map(f => `<button type="button" class="sup-filter-btn ${UIState.alphaFilter === f.id ? 'active' : ''}" onclick="ProgressUI.setAlphaFilter('${f.id}')">${f.label}</button>`).join('')}
                    </div>
                </h3>
                <div class="sup-legend">
                    <span><span class="sup-legend-dot" style="background:#DCFCE7;border:1px solid #4ADE80;"></span>安定</span>
                    <span><span class="sup-legend-dot" style="background:#FEF08A;border:1px solid #EAB308;"></span>克服・定着（過去ミスあり→現在OK）</span>
                    <span><span class="sup-legend-dot" style="background:#FEE2E2;border:1px solid #F87171;"></span>いま苦手</span>
                    <span><span class="sup-legend-dot" style="background:#F1F5F9;border:1px solid #CBD5E1;"></span>未挑戦</span>
                </div>
                <div class="sup-heatmap-grid">${heatmapHtml}</div>
                ${confusionHtml}${weakAlphaHtml}${overcomeAlphaHtml}
            </div>
            <div class="sup-card">
                <h3 class="sup-card-title">⌨️ 5〜8だん ローマ字・パズル・母音・行別マップ</h3>
                ${puzzleSummaryHtml}
                <div style="font-size:12px; font-weight:800; color:#475569; margin-bottom:6px;">母音 A・I・U・E・O 正答率（7・8だん 合算）</div>
                <div class="sup-vowel-grid">${vowelHtml}</div>
                <div style="font-size:12px; font-weight:800; color:#475569; margin:12px 0 6px 0;">10行（あ行〜わ行）の達成度</div>
                <div class="sup-table-wrap">
                    <table class="sup-table" style="min-width:460px;">
                        <thead><tr><th>行</th><th>5だんめ（ローマじ つなぎ）</th><th>8だんめ（ローマじ マスター）</th></tr></thead>
                        <tbody>${rowTableHtml}</tbody>
                    </table>
                </div>
                <div style="font-size:12px; font-weight:800; color:#475569; margin:12px 0 4px 0;">直近のミスが多い文字・単語（5〜8だん）</div>
                ${topMissHtml}
            </div>
            ${uraAnalysisHtml}
        `;
    }

    function renderHistoryTab(data) {
        const PM = getPM();
        const filter = UIState.historyFilter;
        const list = data.sessions.filter(s => filter === 'all' || s.stepId === filter).slice(-50).reverse();

        const filterBtns = [{ id: 'all', label: 'すべて' }].concat(
            PM.STEP_ORDER.map(id => ({ id, label: `${PM.STEPS[id].number}` }))
        ).concat([
            { id: PM.URA_STEP_ID || 'roman0_ura', label: 'EXつなぎ' },
            { id: PM.URA_PUZZLE_STEP_ID || 'roman_puzzle_ura', label: 'EXパズル' },
            { id: PM.URA_MASTER_STEP_ID || 'roman2_ura', label: 'EXマスター' }
        ]);

        const rowsHtml = list.length > 0
            ? list.map(s => {
                const step = (typeof PM.getAnyStep === 'function' ? PM.getAnyStep(s.stepId) : null) || PM.STEPS[s.stepId];
                if (!step) return '';
                const stepBadge = step.isExtra ? `EX ${escapeHtml(step.title)}` : `${step.number}だんめ ${escapeHtml(step.title)}`;
                const tags = formatSettingsTags(s).map(t => `<span class="sup-pill sup-pill-tag">${escapeHtml(t)}</span>`).join(' ');
                const misses = Object.entries(s.itemMistakes || {}).sort((a, b) => b[1] - a[1]).slice(0, 5)
                    .map(([k, c]) => `${escapeHtml(k)}(${c})`).join(', ') || '-';
                return `
                    <tr>
                        <td style="white-space:nowrap; color:#475569;">${formatDateTime(s.timestamp)}</td>
                        <td style="white-space:nowrap; font-weight:800;">${stepBadge}</td>
                        <td>${tags || '-'}</td>
                        <td style="white-space:nowrap; font-weight:800;">${s.accuracy}%${s.score !== null ? ` / ${s.score}点` : ''}</td>
                        <td style="white-space:nowrap;">${formatDuration(s.durationSec)}</td>
                        <td style="color:#991B1B; font-weight:700;">${misses}</td>
                    </tr>
                `;
            }).join('')
            : '<tr><td colspan="6" style="text-align:center; color:#64748B; padding:24px;">該当するプレイ履歴がありません。</td></tr>';

        return `
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
                ${filterBtns.map(b => `<button type="button" class="sup-filter-btn ${filter === b.id ? 'active' : ''}" onclick="ProgressUI.setHistoryFilter('${b.id}')">${b.label}</button>`).join('')}
            </div>
            <div class="sup-table-wrap">
                <table class="sup-table">
                    <thead><tr><th>日時</th><th>ステップ</th><th>条件</th><th>正答率 / スコア</th><th>時間</th><th>ミスがあった文字</th></tr></thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    }

    function renderCompareTab(currentData) {
        const PM = getPM();
        const comparisons = PM.compareSamplePresets();
        const activeId = currentData.samplePresetId;

        const cardsHtml = comparisons.map(({ preset, summary }) => {
            const isActive = activeId === preset.id;
            const towerCells = summary.evaluations.map(ev => {
                const cls = ev.status === 'perfect' ? 'perfect' : (ev.status === 'master' ? 'master' : (ev.effectivePassed ? 'passed' : (ev.playCount > 0 ? 'playing' : '')));
                return `<div class="cmp-tower-cell ${cls}" title="${ev.step.number}だんめ ${escapeHtml(ev.step.title)}">${ev.step.number}</div>`;
            }).join('');

            const overcomeStr = summary.alphabet.overcomeList.length > 0
                ? summary.alphabet.overcomeList.map(l => l.char).join('・')
                : 'なし';
            const weakStr = summary.alphabet.weakList.length > 0
                ? summary.alphabet.weakList.slice(0, 5).map(l => l.char).join('・')
                : 'なし';
            const weakVowels = summary.romaji.vowels
                .filter(v => v.total >= 5 && v.accuracy !== null && v.accuracy < 80)
                .map(v => `${v.key}(${v.accuracy}%)`).join('・') || 'なし';
            const clearedRows = PM.ROW_ORDER
                .map(rk => summary.romaji.step8Rows[rk])
                .filter(r => r.cleared)
                .map(r => r.label.replace('行', '')).join('・') || '未';

            const formatExCell = (ev, shortName) => {
                if (!ev) return '';
                const unlocked = Boolean(ev.unlockInfo && ev.unlockInfo.unlocked);
                if (!unlocked) {
                    return `<div class="cmp-ex-cell locked">🔒 ${shortName}</div>`;
                }
                if (ev.status === 'perfect') {
                    return `<div class="cmp-ex-cell perfect">👑 ${shortName}</div>`;
                }
                if (ev.status === 'master') {
                    return `<div class="cmp-ex-cell master">🏅 ${shortName}</div>`;
                }
                if (ev.effectivePassed) {
                    return `<div class="cmp-ex-cell passed">✓ ${shortName} 合格</div>`;
                }
                if (ev.playCount > 0) {
                    return `<div class="cmp-ex-cell playing">${shortName} 練習中</div>`;
                }
                return `<div class="cmp-ex-cell new">✨ ${shortName} NEW</div>`;
            };
            const formatExMetric = (ev, shortName) => {
                if (!ev) return `${shortName}:-`;
                const unlocked = Boolean(ev.unlockInfo && ev.unlockInfo.unlocked);
                if (!unlocked) return `${shortName}:ロック`;
                if (ev.playCount === 0) return `${shortName}:開放(未挑戦)`;
                const lbl = ev.status === 'perfect' ? 'パーフェクト' : (ev.status === 'master' ? 'マスター' : (ev.effectivePassed ? '合格' : '練習中'));
                return ev.stepId === 'roman_puzzle_ura'
                    ? `${shortName}:${lbl}`
                    : `${shortName}:${lbl}(${ev.clearedGroupsCount}/8)`;
            };
            const exStripHtml = `<div class="cmp-ex-strip">${formatExCell(summary.uraEvaluation, 'EXつなぎ')}${formatExCell(summary.uraPuzzleEvaluation, 'EXパズル')}${formatExCell(summary.uraMasterEvaluation, 'EXマスター')}</div>`;
            const exMetricStr = `${formatExMetric(summary.uraEvaluation, 'うらつなぎ')} ／ ${formatExMetric(summary.uraMasterEvaluation, 'うらマスター')}`;
            const puzzleGenreCount = (summary.romaji && summary.romaji.puzzle && Array.isArray(summary.romaji.puzzle.genres))
                ? summary.romaji.puzzle.genres.length
                : 0;
            const puzzleMetricStr = puzzleGenreCount > 0 ? ` ／ 6だんめジャンル ${puzzleGenreCount}/5` : '';

            return `
                <div class="cmp-card ${isActive ? 'active' : ''}">
                    <div class="cmp-head">
                        <div>
                            <h3 class="cmp-title">${escapeHtml(preset.title)} ${isActive ? '<span class="step-badge step-badge-playing">表示中</span>' : ''}</h3>
                            <p class="cmp-desc">${escapeHtml(preset.desc)}</p>
                        </div>
                        <span class="cmp-score-pill">${summary.passedCount} / ${summary.totalSteps}</span>
                    </div>
                    <div class="cmp-tower-strip">${towerCells}</div>
                    ${exStripHtml}
                    <div class="cmp-metrics">
                        <div><strong>こども側：</strong>おすすめ ${summary.recommendedStep ? `${summary.recommendedStep.number}だんめ` : '全クリア!'} ／ 克服：${escapeHtml(overcomeStr)} ／ プレイ ${summary.totalPlays}回</div>
                        <div><strong>達成内訳：</strong>マスター ${summary.masterCount} ／ パーフェクト ${summary.perfectCount}${escapeHtml(puzzleMetricStr)}</div>
                        <div><strong>EXうら：</strong>${escapeHtml(exMetricStr)}</div>
                        <div><strong>補助者側：</strong>苦手文字：${escapeHtml(weakStr)} ／ 母音弱め：${escapeHtml(weakVowels)}</div>
                        <div><strong>8だんめクリア行：</strong>${escapeHtml(clearedRows)}</div>
                    </div>
                    <div class="cmp-actions">
                        <button type="button" class="cmp-btn-primary" onclick="ProgressUI.applySamplePreset('${preset.id}', true)">実際のホーム画面で見る</button>
                        <button type="button" class="cmp-btn-secondary" onclick="ProgressUI.applySamplePresetAndAnalyze('${preset.id}')">分析タブで見る</button>
                    </div>
                </div>
            `;
        }).join('');

        const restoreBtn = activeId
            ? `<button type="button" class="sup-filter-btn active" style="background:#EF4444;border-color:#EF4444;" onclick="ProgressUI.exitSampleMode()">${PM.hasRealDataBackup() ? '実データに戻す' : 'テスト表示を終了'}</button>`
            : '';

        return `
            <div class="cmp-banner" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
                <span>5つの成長段階のテストデータを横並びで比較できます。EXうらステージの出現・ヘボン式記録・6だんめジャンル制覇・ステップ開放の変化までそのまま体験できます（元のデータは自動バックアップされます）。</span>
                ${restoreBtn}
            </div>
            <div class="cmp-grid">${cardsHtml}</div>
        `;
    }

    function renderDataTab(summary) {
        const PM = getPM();
        const presetBtns = PM.getSamplePresets().map(p => `
            <button type="button" class="sup-action-btn sample" onclick="ProgressUI.applySamplePreset('${p.id}', false)">
                🧪 ${escapeHtml(p.title)}
            </button>
        `).join('');

        const restoreHtml = (summary.samplePresetId || PM.hasRealDataBackup())
            ? `<button type="button" class="sup-action-btn primary" onclick="ProgressUI.exitSampleMode()">
                ↩️ ${PM.hasRealDataBackup() ? '元の実データに戻す' : 'テスト表示を終了する'}
               </button>`
            : '';

        return `
            <div class="sup-card">
                <h3 class="sup-card-title">🖨️ 共有・バックアップ・データ操作</h3>
                <div class="sup-action-grid">
                    <button type="button" class="sup-action-btn primary" onclick="ProgressUI.printReport()">🖨️ ふりかえりシートを印刷 / PDF</button>
                    <button type="button" class="sup-action-btn" onclick="ProgressUI.copyReportText()">📋 テキスト要約をコピー</button>
                    <button type="button" class="sup-action-btn" onclick="ProgressUI.exportJsonFile()">💾 学習記録を保存 (JSON)</button>
                    <button type="button" class="sup-action-btn" onclick="ProgressUI.triggerImportJson()">📂 学習記録を読み込み (JSON)</button>
                    ${restoreHtml}
                    <button type="button" class="sup-action-btn danger" onclick="ProgressUI.confirmReset()">🗑️ 記録をすべてリセット</button>
                </div>
                <input id="pui-import-file" type="file" accept="application/json,.json" style="display:none;" onchange="ProgressUI.handleImportFile(event)">
                <div style="font-size:12px; color:#64748B;">現在保存されている詳細セッション: <strong>${summary.totalPlays}件</strong></div>
            </div>

            <div class="sup-card">
                <h3 class="sup-card-title">🧪 テスト用データを読み込む（実データは自動バックアップ）</h3>
                <div class="sup-action-grid">${presetBtns}</div>
            </div>

            <div class="sup-card sup-dev-box">
                <details>
                    <summary style="font-size:13px; font-weight:800; color:#334155; cursor:pointer;">🛠️ 開発者向けメモ：会員サイトへの組み込み方法</summary>
                    <pre>ProgressManager.configure({
  userId: 'member_12345',          // 会員ごとに保存キーを分離
  adapter: { load(k) {}, save(k, d) {}, clear(k) {} },
  onSave(data, session) {
    // fetch('/api/typing-progress', { method: 'POST', body: JSON.stringify({ session, data }) });
  }
});</pre>
                </details>
            </div>
        `;
    }

    // ===== 印刷用シート（独立A4プレビューウィンドウ ＋ フォールバック） =====
    function buildPrintSheetContent(mode = 'teacher') {
        const PM = getPM();
        if (!PM) return { titleText: 'まなびのきろく', bodyHtml: '' };

        const summary = PM.getSupporterSummary();
        const name = summary.profileName ? `${escapeHtml(summary.profileName)} さん` : '＿＿＿＿＿＿＿＿＿＿ さん';
        const today = new Date();
        const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;

        if (mode === 'parent') {
            const groups = Array.isArray(summary.groups) ? summary.groups : [];
            const currentGroup = groups.find(g => g.isCurrent) || groups[groups.length - 1] || null;
            const isAllDone = summary.passedCount === summary.totalSteps;
            const currentLead = isAllDone
                ? 'すべての準備ステップをクリアしました！'
                : (currentGroup ? `いまは STEP ${currentGroup.index}「${escapeHtml(currentGroup.title)}」にとりくみ中です。` : 'スタート準備中です。');

            const stepperHtml = groups.map((g, idx) => {
                const stateCls = g.isCompleted ? 'completed' : (g.isCurrent ? 'current' : 'upcoming');
                const badgeText = g.isCompleted ? '✓' : String(g.index);
                const stateText = g.isCompleted ? 'かんりょう' : (g.isCurrent ? 'いまここ' : 'これから');
                const shortLabel = PARENT_SHORT_LABELS[g.id] || g.title;
                const arrow = idx < groups.length - 1
                    ? `<span class="pr-step-arrow ${g.isCompleted ? 'completed' : ''}">→</span>`
                    : '';
                return `
                    <div class="pr-step-node ${stateCls}">
                        <div class="pr-step-illus-wrap">
                            ${getParentGroupIllustration(g.id, 38)}
                            <span class="pr-step-badge-dot">${badgeText}</span>
                        </div>
                        <div class="pr-step-label">${escapeHtml(shortLabel)}</div>
                        <div class="pr-step-state">${stateText}</div>
                    </div>
                    ${arrow}
                `;
            }).join('');

            let growthText = 'これから短いセットで楽しくスタートしていきます。';
            if (summary.alphabet && summary.alphabet.overcomeList.length > 0) {
                growthText = `以前まよっていた「${summary.alphabet.overcomeList.slice(0, 5).map(l => escapeHtml(l.char)).join('・')}」が、今は続けてできるようになっています。`;
            } else if (summary.masterCount > 0) {
                growthText = `${summary.masterCount}つのステップで「マスター」の力を身につけています。`;
            } else if (summary.passedCount > 0) {
                growthText = `${summary.totalSteps}つの準備ステップのうち、${summary.passedCount}つをクリアしています。`;
            }

            const nextPreview = isAllDone
                ? 'この先の本格的なタイピング（運指）レッスンへ自信をもって進めます。'
                : (currentGroup ? currentGroup.parentNextPreview : '');
            const cheerText = isAllDone
                ? 'おうちでは「できたこと」をたくさん褒めてあげてください。'
                : (currentGroup ? (PARENT_CHEER_BY_GROUP[currentGroup.id] || '') : '');

            const unifiedRows = groups.map(g => {
                const st = g.isCompleted ? 'かんりょう' : (g.isCurrent ? 'とりくみ中' : 'これから');
                const stepDetails = g.evaluations.map(ev => {
                    const est = getParentStepStatusLabel(ev).text;
                    const rem = (!ev.effectivePassed && ev.remainingLettersCount !== null && ev.playCount > 0)
                        ? `（あと${ev.remainingLettersCount}もじ）`
                        : '';
                    return `<div class="pr-sub-step"><strong>${ev.step.number}だんめ ${escapeHtml(ev.step.title)}</strong>：${est}${rem}<div class="pr-sub-skill">${escapeHtml(ev.step.parentSkill || '')}</div></div>`;
                }).join('');
                return `
                    <tr>
                        <td class="pr-cell-group">
                            <div class="pr-group-cell-inner">
                                ${getParentGroupIllustration(g.id, 30)}
                                <div>
                                    <div class="pr-group-num">STEP ${g.index}</div>
                                    <div class="pr-group-name">${escapeHtml(g.title)}</div>
                                </div>
                            </div>
                        </td>
                        <td class="pr-cell-status ${g.isCompleted ? 'done' : (g.isCurrent ? 'cur' : '')}">${st}</td>
                        <td>${stepDetails}</td>
                    </tr>
                `;
            }).join('');

            return {
                titleText: `キーボードへのみち おうちのかた向け まなびのきろく（${summary.profileName || '学習者'}）`,
                bodyHtml: `
                    <div class="pr-header pr-header-parent">
                        <div>
                            <h1 class="pr-title">キーボードへのみち おうちのかた向け まなびのきろく</h1>
                            <div class="pr-name">おなまえ：${name}</div>
                        </div>
                        <div class="pr-meta">発行日：${dateStr}<br>クリア ${summary.passedCount}/${summary.totalSteps} ・ ${summary.totalPlays}回 ・ ${formatDuration(summary.totalDurationSec)}</div>
                    </div>

                    <div class="pr-stepper-box">
                        <div class="pr-stepper">${stepperHtml}</div>
                        <div class="pr-purpose-note">タイピング（運指）レッスンの前に、アルファベットからキー位置へ楽しく慣れる4段階です。</div>
                    </div>

                    <div class="pr-two-col">
                        <div class="pr-col-box growth">
                            <h3>🌱 いまの現在地と成長</h3>
                            <p><strong>${currentLead}</strong></p>
                            <p>${growthText}</p>
                            ${(() => {
                                const parts = [];
                                if (summary.uraEvaluation && summary.uraEvaluation.playCount > 0) parts.push(`「うら・ローマじ つなぎ」（${summary.uraEvaluation.clearedGroupsCount}/8グループ達成）`);
                                if (summary.uraPuzzleEvaluation && summary.uraPuzzleEvaluation.playCount > 0) parts.push('「うら・もじあつめ パズル」');
                                if (summary.uraMasterEvaluation && summary.uraMasterEvaluation.playCount > 0) parts.push(`「うら・ローマじ マスター」（${summary.uraMasterEvaluation.clearedGroupsCount}/8グループ達成）`);
                                return parts.length > 0 ? `<p style="color:#312E81;">✨ 発展ステップ${parts.join('・')}にも挑戦中です。</p>` : '';
                            })()}
                        </div>
                        <div class="pr-col-box next">
                            <h3>✨ これから ＆ 見守りポイント</h3>
                            <p>${escapeHtml(nextPreview)}</p>
                            <p class="pr-muted">${escapeHtml(cheerText)}</p>
                        </div>
                    </div>

                    <table class="pr-table pr-table-parent">
                        <thead><tr><th style="width:27%;">まなびステップ</th><th style="width:12%;text-align:center;">ようす</th><th>内容と身につく力</th></tr></thead>
                        <tbody>${unifiedRows}</tbody>
                    </table>

                    <div class="pr-box">
                        <h3>せんせい・おうちの人からのメッセージ</h3>
                        <div class="pr-comment-area"></div>
                    </div>
                `
            };
        }

        const modeLabel = summary.advancementMode === 'manual' ? '補助者の合格スタンプ' : 'アプリ自動判定';
        const printRowsList = summary.evaluations.slice();
        if (summary.uraEvaluation && summary.uraEvaluation.playCount > 0) {
            printRowsList.push(summary.uraEvaluation);
        }
        if (summary.uraMasterEvaluation && summary.uraMasterEvaluation.playCount > 0) {
            printRowsList.push(summary.uraMasterEvaluation);
        }
        const stepRows = printRowsList.map(ev => {
            const stars = '★'.repeat(ev.autoStars) + '☆'.repeat(3 - ev.autoStars);
            const status = ev.status === 'perfect'
                ? 'パーフェクト'
                : (ev.status === 'master'
                    ? 'マスター'
                    : (ev.effectivePassed ? '合格' : (ev.playCount > 0 ? '練習中' : '未挑戦')));
            const best = ev.playCount > 0 ? `${ev.bestAccuracy}%` : '-';
            const label = ev.isExtra ? `EX ${escapeHtml(ev.step.title)}` : `${ev.step.number}だんめ ${escapeHtml(ev.step.title)}`;
            return `
                <tr>
                    <td>${label}</td>
                    <td style="text-align:center;">${status}</td>
                    <td style="text-align:center;">${stars}</td>
                    <td style="text-align:center;">${ev.playCount}回</td>
                    <td style="text-align:center;">${best}</td>
                    <td>${escapeHtml(ev.memo || '')}</td>
                </tr>
            `;
        }).join('');

        const overcomeStr = summary.alphabet.overcomeList.length > 0 ? summary.alphabet.overcomeList.map(l => escapeHtml(l.char)).join('・') : 'なし';
        const weakStr = summary.alphabet.weakList.length > 0 ? summary.alphabet.weakList.slice(0, 8).map(l => escapeHtml(l.char)).join('・') : 'なし';
        const vowelStr = summary.romaji.vowels.filter(v => v.total > 0).map(v => `${v.key}: ${v.accuracy}%`).join(' / ') || '未挑戦';
        const clearedRowsStr = PM.ROW_ORDER.map(rk => summary.romaji.step8Rows[rk]).filter(r => r.cleared).map(r => r.label).join('・') || 'なし';

        return {
            titleText: `キーボードへのみち ふりかえりシート・せんせい用（${summary.profileName || '学習者'}）`,
            bodyHtml: `
                <div class="pr-header">
                    <div>
                        <h1 class="pr-title">キーボードへのみち ふりかえりシート（せんせい用）</h1>
                        <div class="pr-name">おなまえ：${name}</div>
                    </div>
                    <div class="pr-meta">発行日：${dateStr}<br>判定方式：${modeLabel}</div>
                </div>
                <div class="pr-kpi">
                    <div class="pr-kpi-box"><div class="lbl">合格した段</div><div class="val">${summary.passedCount} / ${summary.totalSteps}</div></div>
                    <div class="pr-kpi-box"><div class="lbl">総プレイ回数</div><div class="val">${summary.totalPlays}回</div></div>
                    <div class="pr-kpi-box"><div class="lbl">累計時間</div><div class="val">${formatDuration(summary.totalDurationSec)}</div></div>
                    <div class="pr-kpi-box"><div class="lbl">次のおすすめ</div><div class="val">${summary.recommendedStep ? `${summary.recommendedStep.number}だんめ` : '全クリア!'}</div></div>
                </div>
                <table class="pr-table">
                    <thead><tr><th style="width:28%;">ステップ</th><th style="width:12%;text-align:center;">状態</th><th style="width:11%;text-align:center;">評価</th><th style="width:9%;text-align:center;">回数</th><th style="width:10%;text-align:center;">最高</th><th>メモ</th></tr></thead>
                    <tbody>${stepRows}</tbody>
                </table>
                <div class="pr-box">
                    <h3>成長とつまずきのまとめ</h3>
                    <div style="line-height:1.8; font-size:9.5pt;">
                        <strong>・克服・定着したアルファベット：</strong>${overcomeStr}<br>
                        <strong>・引き続き確認したい文字：</strong>${weakStr}<br>
                        <strong>・母音（A I U E O）正答率：</strong>${vowelStr}<br>
                        <strong>・8だんめ クリア済みの行（10行中）：</strong>${clearedRowsStr}
                    </div>
                </div>
                <div class="pr-box"><h3>せんせい・おうちの人からのコメント</h3><div class="pr-comment-area"></div></div>
            `
        };
    }

    function buildPrintSheet(mode = 'teacher') {
        let container = document.getElementById('print-report-sheet');
        if (!container) {
            container = document.createElement('div');
            container.id = 'print-report-sheet';
            container.className = 'print-only';
            document.body.appendChild(container);
        }
        const { bodyHtml } = buildPrintSheetContent(mode);
        container.innerHTML = bodyHtml;
        return container;
    }

    function buildStandalonePrintDocument(bodyHtml, titleText) {
        const safeTitle = escapeHtml(titleText || 'まなびのきろく');
        return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #E2E8F0;
    color: #1E293B;
    font-family: 'Hiragino Maru Gothic ProN', 'Yu Gothic UI', 'Meiryo', 'M PLUS Rounded 1c', sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .preview-toolbar {
    position: sticky;
    top: 0;
    z-index: 10;
    background: #1E293B;
    color: #FFFFFF;
    padding: 10px 16px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
  }
  .preview-toolbar-actions { display: flex; gap: 8px; }
  .preview-btn {
    border: none;
    border-radius: 8px;
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    font-family: inherit;
  }
  .preview-btn.primary { background: #16A34A; color: #FFFFFF; }
  .preview-btn.secondary { background: #FFFFFF; color: #1E293B; }
  .preview-page {
    width: 210mm;
    min-height: 297mm;
    margin: 16px auto;
    padding: 12mm;
    background: #FFFFFF;
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18);
  }
  .pr-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 12px;
    border-bottom: 3px solid #0284C7;
    padding-bottom: 8px;
    margin-bottom: 12px;
  }
  .pr-header-parent { border-bottom-color: #16A34A; }
  .pr-title { font-size: 15.5pt; font-weight: 800; color: #1E293B; margin: 0; }
  .pr-name { font-size: 10.5pt; font-weight: 700; margin-top: 3px; }
  .pr-meta { font-size: 8.8pt; color: #475569; text-align: right; white-space: nowrap; line-height: 1.5; }
  .pr-stepper-box {
    border: 1px solid #CBD5E1;
    border-radius: 10px;
    padding: 10px 12px 8px 12px;
    margin-bottom: 10px;
    background: #F8FAFC;
  }
  .pr-stepper { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
  .pr-step-node { flex: 1; text-align: center; }
  .pr-step-illus-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border-radius: 12px;
    border: 1.5px solid #CBD5E1;
    background: #FFFFFF;
  }
  .pr-step-node.completed .pr-step-illus-wrap { border-color: #22C55E; background: #F0FDF4; }
  .pr-step-node.current .pr-step-illus-wrap { border-color: #F59E0B; background: #FFFBEB; border-width: 2px; }
  .pr-step-badge-dot {
    position: absolute;
    top: -6px;
    right: -6px;
    width: 18px;
    height: 18px;
    border-radius: 9999px;
    background: #94A3B8;
    color: #FFFFFF;
    font-size: 8pt;
    font-weight: 800;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .pr-step-node.completed .pr-step-badge-dot { background: #16A34A; }
  .pr-step-node.current .pr-step-badge-dot { background: #F59E0B; }
  .pr-step-label { font-size: 9pt; font-weight: 800; margin-top: 4px; color: #1E293B; }
  .pr-step-state { font-size: 7.5pt; font-weight: 700; color: #64748B; }
  .pr-step-node.completed .pr-step-state { color: #166534; }
  .pr-step-node.current .pr-step-state { color: #B45309; }
  .pr-step-arrow { font-size: 14pt; color: #CBD5E1; font-weight: 800; }
  .pr-step-arrow.completed { color: #22C55E; }
  .pr-purpose-note { font-size: 8pt; color: #64748B; text-align: center; margin-top: 6px; }
  .pr-two-col { display: flex; gap: 10px; margin-bottom: 10px; }
  .pr-col-box {
    flex: 1;
    border: 1px solid #CBD5E1;
    border-left: 4px solid #CBD5E1;
    border-radius: 8px;
    padding: 8px 10px;
    background: #FFFFFF;
  }
  .pr-col-box.growth { border-left-color: #22C55E; }
  .pr-col-box.next { border-left-color: #F59E0B; }
  .pr-col-box h3 { font-size: 9.5pt; margin: 0 0 4px 0; color: #1E293B; }
  .pr-col-box p { font-size: 8.8pt; line-height: 1.5; margin: 0 0 3px 0; color: #334155; }
  .pr-col-box .pr-muted { color: #64748B; font-size: 8.3pt; }
  .pr-kpi { display: flex; gap: 8px; margin-bottom: 10px; }
  .pr-kpi-box {
    flex: 1;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 7px 8px;
    text-align: center;
  }
  .pr-kpi-box .lbl { font-size: 8pt; color: #64748B; font-weight: 700; }
  .pr-kpi-box .val { font-size: 12pt; font-weight: 800; color: #1E293B; }
  .pr-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 8.8pt; }
  .pr-table th, .pr-table td { border: 1px solid #94A3B8; padding: 6px 8px; text-align: left; vertical-align: middle; }
  .pr-table th { background: #F1F5F9; font-weight: 800; color: #334155; }
  .pr-table-parent td { padding: 7px 8px; }
  .pr-group-cell-inner { display: flex; align-items: center; gap: 6px; }
  .pr-group-num { font-size: 7.5pt; font-weight: 800; color: #64748B; }
  .pr-group-name { font-size: 8.5pt; font-weight: 800; color: #1E293B; line-height: 1.3; }
  .pr-cell-status { text-align: center; font-weight: 800; font-size: 8.5pt; color: #475569; }
  .pr-cell-status.done { color: #166534; background: #F0FDF4; }
  .pr-cell-status.cur { color: #92400E; background: #FFFBEB; }
  .pr-sub-step { font-size: 8.5pt; line-height: 1.4; margin-bottom: 4px; }
  .pr-sub-step:last-child { margin-bottom: 0; }
  .pr-sub-skill { font-size: 7.8pt; color: #64748B; }
  .pr-box {
    border: 1px solid #94A3B8;
    border-radius: 8px;
    padding: 8px 10px;
    margin-bottom: 10px;
    page-break-inside: avoid;
  }
  .pr-box h3 { font-size: 9.5pt; margin: 0 0 4px 0; color: #1E293B; }
  .pr-comment-area {
    min-height: 54px;
    border: 1px dashed #94A3B8;
    border-radius: 6px;
    padding: 6px;
    margin-top: 4px;
  }
  @media print {
    html, body { background: #FFFFFF !important; }
    .preview-toolbar { display: none !important; }
    .preview-page {
      width: auto !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      box-shadow: none !important;
    }
  }
</style>
</head>
<body>
  <div class="preview-toolbar">
    <span>印刷先で「PDFに保存」を選ぶとPDFファイルにできます（設定の「背景のグラフィック」ON推奨）</span>
    <div class="preview-toolbar-actions">
      <button type="button" class="preview-btn primary" onclick="window.print()">🖨️ 印刷 / PDFに保存</button>
      <button type="button" class="preview-btn secondary" onclick="window.close()">とじる</button>
    </div>
  </div>
  <main class="preview-page">${bodyHtml}</main>
</body>
</html>`;
    }

    // ===== ハンドラ =====
    function refreshHostPortal() {
        renderSampleBar();
        if (typeof root.renderHome === 'function') {
            root.renderHome();
        }
    }

    function closeOverlay(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
        if (typeof ModalScrollLock !== 'undefined') ModalScrollLock.unlock(id);
    }

    function switchSupporterTab(tab) {
        UIState.supporterTab = tab;
        renderSupporterDashboard();
    }

    function setAlphaFilter(filter) {
        UIState.alphaFilter = filter;
        renderSupporterDashboard();
    }

    function setHistoryFilter(filter) {
        UIState.historyFilter = filter;
        renderSupporterDashboard();
    }

    function setAdvancementMode(mode) {
        const PM = getPM();
        if (!PM) return;
        PM.setAdvancementMode(mode);
        renderSupporterDashboard();
        refreshHostPortal();
        showToast(mode === 'manual' ? '補助者の合格スタンプ判定に切り替えました' : 'アプリ自動判定に切り替えました');
    }

    function toggleManualPass(appId, passed) {
        const PM = getPM();
        if (!PM) return;
        PM.setManualPass(appId, passed);
        renderSupporterDashboard();
        refreshHostPortal();
        showToast(passed ? '合格スタンプを押しました' : '合格スタンプを外しました');
    }

    function setUnlockMode(mode) {
        const PM = getPM();
        if (!PM) return;
        PM.setUnlockMode(mode);
        renderSupporterDashboard();
        refreshHostPortal();
        showToast(mode === 'free' ? 'ぜんぶのステップを開放しました' : 'グループ順の段階開放に切り替えました');
    }

    function toggleManualUnlock(appId, unlocked) {
        const PM = getPM();
        if (!PM) return;
        PM.setManualUnlock(appId, unlocked);
        renderSupporterDashboard();
        refreshHostPortal();
        showToast(unlocked ? 'このステップを個別開放しました' : '個別開放を解除しました');
    }

    function toggleSupporterSettings() {
        UIState.settingsOpen = !UIState.settingsOpen;
        renderSupporterDashboard();
    }

    function toggleCriteriaRef() {
        UIState.criteriaOpen = !UIState.criteriaOpen;
        renderSupporterDashboard();
    }

    function saveStepMemo(appId, value) {
        const PM = getPM();
        if (!PM) return;
        PM.setStepMemo(appId, value);
        showToast('メモを保存しました');
    }

    function saveProfileName(value) {
        const PM = getPM();
        if (!PM) return;
        PM.setProfileName(value);
        refreshHostPortal();
        showToast('表示名を保存しました');
    }

    function applySamplePreset(presetId, closeModal) {
        const PM = getPM();
        if (!PM) return;
        PM.loadSamplePreset(presetId);
        if (closeModal) closeOverlay('supporter-overlay');
        else renderSupporterDashboard();
        refreshHostPortal();
        const preset = PM.getSamplePresets().find(p => p.id === presetId);
        showToast(`テストデータ「${preset ? preset.label : presetId}」を表示中`);
    }

    function applySamplePresetAndAnalyze(presetId) {
        const PM = getPM();
        if (!PM) return;
        PM.loadSamplePreset(presetId);
        UIState.supporterTab = 'analysis';
        renderSupporterDashboard();
        refreshHostPortal();
    }

    function exitSampleMode() {
        const PM = getPM();
        if (!PM) return;
        PM.restoreRealDataFromBackup();
        renderSupporterDashboard();
        refreshHostPortal();
        showToast('元のデータに戻しました');
    }

    function printReport(mode = 'teacher') {
        const { bodyHtml, titleText } = buildPrintSheetContent(mode);
        let opened = null;
        try {
            if (typeof root.open === 'function') {
                opened = root.open('', '_blank', 'width=920,height=1020');
            }
        } catch (e) {
            opened = null;
        }
        if (opened && opened.document) {
            try {
                opened.document.open();
                opened.document.write(buildStandalonePrintDocument(bodyHtml, titleText));
                opened.document.close();
                if (typeof opened.focus === 'function') opened.focus();
                showToast('印刷プレビューを開きました');
                return;
            } catch (e) {
                // fall through to inline fallback
            }
        }

        // フォールバック（ポップアップブロック時）
        buildPrintSheet(mode);
        const body = document.body;
        if (body && body.classList) body.classList.add('pui-printing');
        const cleanup = () => {
            if (body && body.classList) body.classList.remove('pui-printing');
            if (typeof root.removeEventListener === 'function') {
                root.removeEventListener('afterprint', cleanup);
            }
        };
        if (typeof root.addEventListener === 'function') {
            root.addEventListener('afterprint', cleanup);
        }
        const runPrint = () => {
            if (typeof root.print === 'function') root.print();
            if (typeof root.setTimeout === 'function') root.setTimeout(cleanup, 1200);
        };
        if (typeof root.requestAnimationFrame === 'function') {
            root.requestAnimationFrame(() => root.requestAnimationFrame(runPrint));
        } else {
            runPrint();
        }
    }

    function copyReportText() {
        const PM = getPM();
        if (!PM) return;
        const text = PM.buildTextReport();
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(() => showToast('テキスト要約をコピーしました')).catch(() => fallbackCopy(text));
        } else {
            fallbackCopy(text);
        }
    }

    function fallbackCopy(text) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand('copy');
            showToast('テキスト要約をコピーしました');
        } catch (e) {
            showToast('コピーできませんでした');
        }
        ta.remove();
    }

    function exportJsonFile() {
        const PM = getPM();
        if (!PM) return;
        const blob = new Blob([PM.exportJSON()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `typing_unified_progress_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('学習記録を保存しました');
    }

    function triggerImportJson() {
        const input = document.getElementById('pui-import-file');
        if (input) {
            input.value = '';
            input.click();
        }
    }

    function handleImportFile(event) {
        const PM = getPM();
        const file = event && event.target && event.target.files && event.target.files[0];
        if (!file || !PM) return;
        const reader = new FileReader();
        reader.onload = () => {
            const res = PM.importJSON(String(reader.result || ''));
            if (res.ok) {
                renderSupporterDashboard();
                refreshHostPortal();
                showToast('学習記録を読み込みました');
            } else {
                showToast(res.error || '読み込みに失敗しました');
            }
        };
        reader.readAsText(file);
    }

    function setAlphabetReadingScript(script) {
        if (typeof AlphabetReading === 'undefined') return;
        const next = AlphabetReading.setScript(script);
        renderSupporterDashboard();
        if (typeof refreshHostPortal === 'function') refreshHostPortal();
        showToast(next === 'hiragana'
            ? 'よみ表記を「ひらがな」に切り替えました'
            : 'よみ表記を「カタカナ（基本）」に切り替えました');
    }

    function confirmReset() {
        const PM = getPM();
        if (!PM) return;
        if (!window.confirm('すべての学習記録とスタンプ・メモを削除します。よろしいですか？')) return;
        PM.resetAll();
        renderSupporterDashboard();
        refreshHostPortal();
        showToast('記録をリセットしました');
    }

    function setKidRomajiView(view) {
        UIState.kidRomajiView = view === 'table' ? 'table' : 'row';
        const prevOverlay = document.getElementById('kid-zukan-overlay');
        const prevBody = prevOverlay && typeof prevOverlay.querySelector === 'function' ? prevOverlay.querySelector('.pui-modal-body') : null;
        const savedScroll = prevBody ? prevBody.scrollTop : 0;
        openKidModal();
        const nextOverlay = document.getElementById('kid-zukan-overlay');
        const nextBody = nextOverlay && typeof nextOverlay.querySelector === 'function' ? nextOverlay.querySelector('.pui-modal-body') : null;
        if (nextBody) nextBody.scrollTop = savedScroll;
    }

    function setKidUraView(view) {
        UIState.kidUraView = view === 'table' ? 'table' : 'row';
        const prevOverlay = document.getElementById('kid-zukan-overlay');
        const prevBody = prevOverlay && typeof prevOverlay.querySelector === 'function' ? prevOverlay.querySelector('.pui-modal-body') : null;
        const savedScroll = prevBody ? prevBody.scrollTop : 0;
        openKidModal();
        const nextOverlay = document.getElementById('kid-zukan-overlay');
        const nextBody = nextOverlay && typeof nextOverlay.querySelector === 'function' ? nextOverlay.querySelector('.pui-modal-body') : null;
        if (nextBody) nextBody.scrollTop = savedScroll;
    }

    root.ProgressUI = {
        renderGameResultBanner,
        renderSampleBar,
        openKidModal,
        setKidRomajiView,
        setKidUraView,
        openParentModal,
        openSupporterDashboard,
        renderSupporterDashboard,
        closeOverlay,
        switchSupporterTab,
        setAlphaFilter,
        setHistoryFilter,
        setAdvancementMode,
        setUnlockMode,
        setAlphabetReadingScript,
        toggleManualPass,
        toggleManualUnlock,
        toggleSupporterSettings,
        toggleCriteriaRef,
        saveStepMemo,
        saveProfileName,
        applySamplePreset,
        applySamplePresetAndAnalyze,
        exitSampleMode,
        printReport,
        copyReportText,
        exportJsonFile,
        triggerImportJson,
        handleImportFile,
        confirmReset
    };
})(typeof window !== 'undefined' ? window : globalThis);
