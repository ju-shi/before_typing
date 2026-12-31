// 統合版（kids_roman-typing_unified）学習進捗・成長記録・分析エンジン
// js/common.js の直後に読み込むこと。既存の ProgressManager を破壊せず拡張します。
// 会員サイトへの組み込みを見据え、userId 単位の名前空間分離と adapter 差し替えに対応。
(function (root) {
    'use strict';

    const STORAGE_KEY_PREFIX = 'kids_roman_typing_unified_progress_v2';
    const LEGACY_STORAGE_KEY = 'kids_roman_typing_progress_v1';
    const BACKUP_KEY = 'kids_roman_typing_unified_real_backup_v2';
    const SCHEMA_VERSION = 2;
    const MAX_SESSIONS = 200;
    const RECENT_WINDOW = 5;

    const FALLBACK_CURRICULUM = [
        { id: 'abc_b', step: 1, title: 'アルファベット A-Z', file: 'abc_b.html', device: 'touch' },
        { id: 'abc_read', step: 2, title: 'アルファベット よみ', file: 'abc_read.html', device: 'touch' },
        { id: 'abc_s', step: 3, title: 'こもじあて', file: 'abc_s.html', device: 'touch' },
        { id: 'abc_upper', step: 4, title: 'おおもじあて', file: 'abc_upper.html', device: 'touch' },
        { id: 'roman0', step: 5, title: 'ローマじ つなぎ', file: 'roman0.html', device: 'keyboard' },
        { id: 'roman_puzzle', step: 6, title: 'もじあつめ パズル', file: 'roman_puzzle.html', device: 'keyboard' },
        { id: 'roman1', step: 7, title: 'ローマじ AIUEO', file: 'roman1.html', device: 'keyboard' },
        { id: 'roman2', step: 8, title: 'ローマじ マスター', file: 'roman2.html', device: 'keyboard' }
    ];

    const ACTIVE_CURRICULUM = (typeof CURRICULUM !== 'undefined' && Array.isArray(CURRICULUM))
        ? CURRICULUM
        : FALLBACK_CURRICULUM;

    const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const ROW_ORDER = ['a', 'ka', 'sa', 'ta', 'na', 'ha', 'ma', 'ya', 'ra', 'wa'];
    const ROW_LABELS = {
        a: 'あ行',
        ka: 'か行',
        sa: 'さ行',
        ta: 'た行',
        na: 'な行',
        ha: 'は行',
        ma: 'ま行',
        ya: 'や行',
        ra: 'ら行',
        wa: 'わ行'
    };
    const VOWELS = ['A', 'I', 'U', 'E', 'O'];
    const GENRE_LABELS = {
        animal: 'どうぶつ',
        food: 'たべもの',
        vehicle: 'のりもの',
        school: 'がっこう',
        dakuon: 'が〜ぱ',
        n_sound: '「ん」のことば',
        sokuon: 'ちいさい「っ」',
        youon: 'きゃ〜ぴゃ',
        all: 'ぜんぶ'
    };

    const CONFUSION_PAIRS = [
        ['B', 'D'],
        ['P', 'Q'],
        ['C', 'S'],
        ['G', 'J'],
        ['M', 'N'],
        ['I', 'L']
    ];

    const LEARNING_GROUPS = [
        {
            id: 'group1',
            index: 1,
            title: 'アルファベットの形と読み（大文字）',
            shortTitle: '1〜2だん 大文字の形・読み',
            parentGoal: 'キーボードに並んでいる大文字A〜Zの形と読み方に慣れ、すべての文字を正しく見分けられる土台をつくります。',
            parentNextPreview: 'すべての大文字がわかると、次は「大文字と小文字の組み合わせ」へ進みます。',
            steps: ['abc_b', 'abc_read'],
            prereqGroupId: null,
            anyOrder: true
        },
        {
            id: 'group2',
            index: 2,
            title: '大文字と小文字の組み合わせ',
            shortTitle: '3〜4だん 大文字・小文字',
            parentGoal: '英語やローマ字でよく見る小文字と、キーボード上の大文字を頭の中でパッとつなげられるようにします。',
            parentNextPreview: '大文字と小文字がつながると、いよいよ「ローマ字のしくみ」に進みます。',
            steps: ['abc_s', 'abc_upper'],
            prereqGroupId: 'group1',
            anyOrder: true
        },
        {
            id: 'group3',
            index: 3,
            title: 'ローマ字のしくみ（子音＋母音）',
            shortTitle: '5〜6だん ローマ字のしくみ',
            parentGoal: '「K＋A＝か」のように、2つのアルファベットを組み合わせてひらがなを作るルールを楽しく理解します。',
            parentNextPreview: 'ローマ字のしくみがわかると、最後はキーボードのキー位置に楽しく慣れるステップへ進みます。',
            steps: ['roman0', 'roman_puzzle'],
            prereqGroupId: 'group2',
            anyOrder: false
        },
        {
            id: 'group4',
            index: 4,
            title: 'キーボードのキー位置に慣れる',
            shortTitle: '7〜8だん キー位置の定着',
            parentGoal: '本格的なタイピング（運指）レッスンの前段階として、母音や50音のキーがどこにあるかを遊びながら体で覚えます。',
            parentNextPreview: 'すべての準備が完了！この先の本格的なタイピングレッスンへ自信をもって進めます。',
            steps: ['roman1', 'roman2'],
            prereqGroupId: 'group3',
            anyOrder: false
        }
    ];

    const STEP_META_DEF = {
        abc_b: {
            phase: 1,
            groupId: 'group1',
            shortName: 'A-Z',
            passHintKid: 'A〜Zの 26もじを ぜんぶ クリアしよう（5もんずつでもOK）',
            passHintAdult: '全26文字を1回以上ノーミスでクリア（分割OK）',
            masterHintAdult: '全26文字クリア＋苦手0＋10問以上で正答率90%以上',
            parentSkill: '音を聞いて、大文字A〜Zの形を正しく見つける力'
        },
        abc_read: {
            phase: 1,
            groupId: 'group1',
            shortName: 'よみ',
            passHintKid: 'A〜Zの 26もじを ぜんぶ クリアしよう（5もんずつでもOK）',
            passHintAdult: '全26文字を1回以上ノーミスでクリア（分割OK）',
            masterHintAdult: '全26文字クリア＋苦手0＋10問以上で正答率90%以上',
            parentSkill: '大文字を見て、読み方と結びつける力'
        },
        abc_s: {
            phase: 1,
            groupId: 'group2',
            shortName: 'こもじ',
            passHintKid: 'A〜Zの 26もじを ぜんぶ クリアしよう（5もんずつでもOK）',
            passHintAdult: '全26文字を1回以上ノーミスでクリア（分割OK）',
            masterHintAdult: '全26文字クリア＋苦手0＋10問以上で正答率90%以上',
            parentSkill: '大文字からペアの小文字を見つける力'
        },
        abc_upper: {
            phase: 1,
            groupId: 'group2',
            shortName: 'おおもじ',
            passHintKid: 'A〜Zの 26もじを ぜんぶ クリアしよう（5もんずつでもOK）',
            passHintAdult: '全26文字を1回以上ノーミスでクリア（分割OK）',
            masterHintAdult: '全26文字クリア＋苦手0＋10問以上で正答率90%以上',
            parentSkill: '小文字からキーボード上の大文字を見つける力'
        },
        roman0: {
            phase: 2,
            groupId: 'group3',
            shortName: 'つなぎ',
            passHintKid: '3つの ぎょう いじょうを クリアしよう（5もんずつでもOK）',
            passHintAdult: '3行以上クリア（各行3問以上＆80%以上・分割OK）',
            masterHintAdult: '全10行クリア、または3行以上クリア後にヒントOFF10問90%以上（20問5行以上95%も可）',
            parentSkill: '「子音＋母音＝ひらがな」の組み立てルールを理解する力'
        },
        roman_puzzle: {
            phase: 2,
            groupId: 'group3',
            shortName: 'パズル',
            passHintKid: '1せっと クリア（せいかいりつ 75%いじょう）',
            passHintAdult: '3問以上クリアかつ正答率75%以上',
            masterHintAdult: '2ジャンル以上ノーミス、または条件付き4問以上ノーミス',
            parentSkill: '身近なことばをローマ字の並びとしてイメージする力'
        },
        roman1: {
            phase: 3,
            groupId: 'group4',
            shortName: 'AIUEO',
            passHintKid: 'AIUEOぜんぶ うって 10もんせいかい＆80%いじょう',
            passHintAdult: 'A〜Oの全5母音を出題済みで、正解10問以上かつ正答率80%以上（ノーミス8問以上もOK）',
            masterHintAdult: 'ゆっくり以外で正解15問以上＆90%以上（ノーミス12問以上もOK）',
            parentSkill: '使用頻度の高い母音（A・I・U・E・O）のキー位置に慣れる力'
        },
        roman2: {
            phase: 3,
            groupId: 'group4',
            shortName: 'マスター',
            passHintKid: '10ぎょう えらんで せいかいりつ 80%いじょう',
            passHintAdult: '全10行選択で正答率80%以上（マスター：10行100%、パーフェクト：10行60秒ノーミス）',
            masterHintAdult: '全10行選択で正答率100%（ノーミス）',
            parentSkill: '50音全体のキー位置を楽しみながら定着させる力（運指レッスンの準備）'
        }
    };

    const STEPS = {};
    const STEP_ORDER = [];
    ACTIVE_CURRICULUM.forEach(item => {
        const extra = STEP_META_DEF[item.id] || {
            phase: 1,
            groupId: 'group1',
            shortName: item.title,
            passHintKid: 'くりあ しよう',
            passHintAdult: 'クリア条件を達成',
            masterHintAdult: 'マスター条件を達成',
            parentSkill: item.title
        };
        STEPS[item.id] = {
            id: item.id,
            number: item.step,
            step: item.step,
            file: item.file,
            title: item.title,
            device: item.device,
            phase: extra.phase,
            groupId: extra.groupId,
            shortName: extra.shortName,
            passHintKid: extra.passHintKid,
            passHintAdult: extra.passHintAdult,
            masterHintAdult: extra.masterHintAdult,
            parentSkill: extra.parentSkill
        };
        STEP_ORDER.push(item.id);
    });

    const URA_STEP_ID = 'roman0_ura';
    const URA_PUZZLE_STEP_ID = 'roman_puzzle_ura';
    const URA_MASTER_STEP_ID = 'roman2_ura';
    const URA_ROW_ORDER = ['ga', 'za', 'da', 'ba', 'pa', 'yoon1', 'yoon2', 'yoon3'];
    const URA_ROW_LABELS = {
        ga: 'が行',
        za: 'ざ行',
        da: 'だ行',
        ba: 'ば行',
        pa: 'ぱ行',
        yoon1: 'きゃ・しゃ・ちゃ',
        yoon2: 'にゃ・ひゃ・みゃ・りゃ',
        yoon3: 'ぎゃ・じゃ・びゃ・ぴゃ'
    };
    const URA_ROW_SHORT_LABELS = {
        ga: 'が',
        za: 'ざ',
        da: 'だ',
        ba: 'ば',
        pa: 'ぱ',
        yoon1: 'きゃ等',
        yoon2: 'にゃ等',
        yoon3: 'ぎゃ等'
    };
    const EX_STEPS = {
        roman0_ura: {
            id: 'roman0_ura',
            isExtra: true,
            number: 'EX',
            step: 'EX',
            file: 'roman0.html?mode=ura',
            title: 'うら・ローマじ つなぎ',
            desc: '「が・ぱ・しゃ」に ちょうせん！',
            shortName: 'うらつなぎ',
            device: 'keyboard',
            phase: 2,
            groupId: 'extra',
            passHintKid: '3グループ いじょうを クリアしよう（5もんずつでもOK）',
            passHintAdult: '3グループ以上クリア（各3問以上＆80%以上・分割OK）',
            masterHintAdult: '全8グループクリア、または3グループ以上クリア後にヒントOFF10問90%以上（20問4群以上95%も可）',
            parentSkill: '濁音・半濁音・拗音（きゃ・しゃ等）のローマ字の仕組みを理解する力'
        },
        roman_puzzle_ura: {
            id: 'roman_puzzle_ura',
            isExtra: true,
            number: 'EX',
            step: 'EX',
            file: 'roman_puzzle.html?mode=ura',
            title: 'うら・もじあつめ パズル',
            desc: '「が・ん・っ・ゃ」で ことばをつくる',
            shortName: 'うらパズル',
            device: 'keyboard',
            phase: 2,
            groupId: 'extra',
            passHintKid: '3もん いじょう クリア（75% いじょう）',
            passHintAdult: '3問以上クリアかつ正答率75%以上（マスター：2種類以上ノーミスまたはミックス／ヒントOFFノーミス、パーフェクト：うらミックス10問ノーミス）',
            masterHintAdult: '2種類以上ノーミス、またはうらミックス・ヒントOFF・最短3回以上でノーミス',
            parentSkill: '濁音・半濁音・ん・促音・拗音を含む単語のローマ字つづりを考える力'
        },
        roman2_ura: {
            id: 'roman2_ura',
            isExtra: true,
            number: 'EX',
            step: 'EX',
            file: 'roman2.html?mode=ura',
            title: 'うら・ローマじ マスター',
            desc: '「が・ぱ・しゃ」を すばやく うつ',
            shortName: 'うらマスター',
            device: 'keyboard',
            phase: 3,
            groupId: 'extra',
            passHintKid: '8グループ えらんで せいかいりつ 80%いじょう',
            passHintAdult: '全8グループ選択で正答率80%以上（マスター：8グループ100%、パーフェクト：8グループ60秒ノーミス）',
            masterHintAdult: '全8グループ選択で正答率100%（ノーミス）',
            parentSkill: '濁音・半濁音・拗音のキー位置を実践的に定着させる力'
        }
    };
    const EX_STEP_ORDER = [URA_STEP_ID, URA_PUZZLE_STEP_ID, URA_MASTER_STEP_ID];

    function getAnyStep(id) {
        return STEPS[id] || EX_STEPS[id] || null;
    }

    const SAMPLE_PRESETS = [
        {
            id: 'beginner',
            label: '① ゆい',
            title: '① はじめたばかり・ゆい',
            badge: '1〜2だん中心',
            desc: '1だんめを5問・10問の分割積み上げで合格し、2だんめの読みを練習し始めた段階。'
        },
        {
            id: 'growing',
            label: '② たろう',
            title: '② ぐんぐん成長中・たろう',
            badge: '1〜4だん＋5〜6だん個別開放',
            desc: 'B/D定着・C克服直後（👍グッド）・P/Q混同あり。5だんめ・6だんめを個別開放で体験中。'
        },
        {
            id: 'romaji',
            label: '③ はな',
            title: '③ ローマ字チャレンジ中・はな',
            badge: '1〜7だん合格・EXつなぎ出現',
            desc: '5だんめ全10行クリアで「EXうらつなぎ」が✨初出現！ヘボン式・6だんめ3ジャンル・7だんめノーミス・8だんめさ行を練習中。'
        },
        {
            id: 'master',
            label: '④ そら',
            title: '④ 8だんクリア！・そら',
            badge: '全8だん達成・EX挑戦中',
            desc: '全8だんマスター達成！自動開放された「EXうらつなぎ（合格）」「EXうらマスター（練習中）」に挑戦中。'
        },
        {
            id: 'all_perfect',
            label: '⑤ れお',
            title: '⑤ ぜんぶパーフェクト！・れお',
            badge: '全8だん＋EX虹色',
            desc: '全8だん＋EXうら2種すべて全範囲ノーミス達成！虹色てっぺん・特別ダンス・6だんめ全5ジャンル制覇を確認できます。'
        }
    ];

    function isSameLocalDay(isoA, isoB) {
        if (!isoA || !isoB) return false;
        const a = new Date(isoA);
        const b = new Date(isoB);
        if (isNaN(a.getTime()) || isNaN(b.getTime())) return false;
        return a.getFullYear() === b.getFullYear() &&
               a.getMonth() === b.getMonth() &&
               a.getDate() === b.getDate();
    }

    function nowIso() {
        return new Date().toISOString();
    }

    function createDefaultStepMeta() {
        return {
            played: false,
            legacyCleared: false,
            allChars: false,
            perfect: false,
            playCount: 0,
            clearCount: 0,
            lastPlayedAt: null,
            manualPassed: false,
            manualPassedAt: null,
            manualUnlocked: false,
            manualUnlockedAt: null,
            memo: ''
        };
    }

    function createEmptyData(userId) {
        const steps = {};
        STEP_ORDER.forEach(id => {
            steps[id] = createDefaultStepMeta();
        });
        const extras = {};
        EX_STEP_ORDER.forEach(id => {
            extras[id] = createDefaultStepMeta();
        });
        return {
            schemaVersion: SCHEMA_VERSION,
            userId: userId || 'local-default',
            profileName: '',
            samplePresetId: null,
            updatedAt: null,
            settings: {
                advancementMode: 'auto', // 'auto' | 'manual'
                unlockMode: 'grouped'    // 'grouped' | 'free'
            },
            steps,
            extras,
            sessions: []
        };
    }

    function normalizeData(raw, fallbackUserId) {
        const base = createEmptyData(fallbackUserId);
        if (!raw || typeof raw !== 'object') return base;

        base.schemaVersion = SCHEMA_VERSION;
        base.userId = typeof raw.userId === 'string' && raw.userId ? raw.userId : base.userId;
        base.profileName = typeof raw.profileName === 'string' ? raw.profileName : '';
        base.samplePresetId = typeof raw.samplePresetId === 'string' && raw.samplePresetId ? raw.samplePresetId : null;
        base.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : null;

        if (raw.settings && (raw.settings.advancementMode === 'auto' || raw.settings.advancementMode === 'manual')) {
            base.settings.advancementMode = raw.settings.advancementMode;
        }
        if (raw.settings && (raw.settings.unlockMode === 'grouped' || raw.settings.unlockMode === 'free')) {
            base.settings.unlockMode = raw.settings.unlockMode;
        }

        if (raw.steps && typeof raw.steps === 'object') {
            STEP_ORDER.forEach(id => {
                const s = raw.steps[id];
                if (s && typeof s === 'object') {
                    base.steps[id] = {
                        played: Boolean(s.played || s.legacyCleared || (Number(s.playCount) || 0) > 0),
                        legacyCleared: Boolean(s.legacyCleared),
                        allChars: Boolean(s.allChars),
                        perfect: Boolean(s.perfect),
                        playCount: Math.max(0, Number(s.playCount) || 0),
                        clearCount: Math.max(0, Number(s.clearCount) || 0),
                        lastPlayedAt: typeof s.lastPlayedAt === 'string' ? s.lastPlayedAt : null,
                        manualPassed: Boolean(s.manualPassed),
                        manualPassedAt: typeof s.manualPassedAt === 'string' ? s.manualPassedAt : null,
                        manualUnlocked: Boolean(s.manualUnlocked),
                        manualUnlockedAt: typeof s.manualUnlockedAt === 'string' ? s.manualUnlockedAt : null,
                        memo: typeof s.memo === 'string' ? s.memo : ''
                    };
                }
            });
        }

        if (raw.extras && typeof raw.extras === 'object') {
            EX_STEP_ORDER.forEach(id => {
                const s = raw.extras[id];
                if (s && typeof s === 'object') {
                    base.extras[id] = {
                        played: Boolean(s.played || s.legacyCleared || (Number(s.playCount) || 0) > 0),
                        legacyCleared: Boolean(s.legacyCleared),
                        allChars: Boolean(s.allChars),
                        perfect: Boolean(s.perfect),
                        playCount: Math.max(0, Number(s.playCount) || 0),
                        clearCount: Math.max(0, Number(s.clearCount) || 0),
                        lastPlayedAt: typeof s.lastPlayedAt === 'string' ? s.lastPlayedAt : null,
                        manualPassed: Boolean(s.manualPassed),
                        manualPassedAt: typeof s.manualPassedAt === 'string' ? s.manualPassedAt : null,
                        manualUnlocked: Boolean(s.manualUnlocked),
                        manualUnlockedAt: typeof s.manualUnlockedAt === 'string' ? s.manualUnlockedAt : null,
                        memo: typeof s.memo === 'string' ? s.memo : ''
                    };
                }
            });
        }

        if (Array.isArray(raw.sessions)) {
            base.sessions = raw.sessions
                .filter(s => s && typeof s === 'object' && Boolean(STEPS[s.stepId] || EX_STEPS[s.stepId]))
                .slice(-MAX_SESSIONS);
        }

        return base;
    }

    function extractBaseMistakeKey(key) {
        if (typeof key !== 'string') return '';
        const idx = key.indexOf('(');
        return idx > 0 ? key.slice(0, idx) : key;
    }

    function computeRowMapFromSessions(sessions, order = ROW_ORDER, labels = ROW_LABELS) {
        const map = {};
        order.forEach(rowKey => {
            map[rowKey] = {
                rowKey,
                label: labels[rowKey] || rowKey,
                tested: 0,
                correct: 0,
                misses: 0,
                accuracy: null,
                cleared: false,
                sessionCount: 0
            };
        });

        sessions.forEach(s => {
            const hasRowStats = s.rowStats && typeof s.rowStats === 'object';
            const selectedRows = s.settings && Array.isArray(s.settings.selectedRows) ? s.settings.selectedRows : [];
            const seenInSession = new Set();

            if (hasRowStats) {
                Object.keys(s.rowStats).forEach(rk => {
                    if (!map[rk]) return;
                    const rs = s.rowStats[rk] || {};
                    const tested = Number(rs.tested) || 0;
                    const correct = Number(rs.correct) || 0;
                    const misses = Number(rs.misses) || 0;
                    if (tested > 0 || correct > 0 || misses > 0) {
                        map[rk].tested += tested;
                        map[rk].correct += correct;
                        map[rk].misses += misses;
                        map[rk].sessionCount += 1;
                        seenInSession.add(rk);

                        const denom = tested > 0 ? Math.max(tested, correct + misses) : (correct + misses);
                        const sessAcc = denom > 0 ? (correct / denom) * 100 : 0;
                        if (tested >= 3 && sessAcc >= 80) {
                            map[rk].cleared = true;
                        }
                    }
                });
            }

            if ((s.stepId === 'roman2' || s.stepId === URA_MASTER_STEP_ID) && s.clearCount >= 8 && s.accuracy >= 80) {
                selectedRows.forEach(rk => {
                    if (map[rk]) {
                        map[rk].cleared = true;
                        if (!seenInSession.has(rk)) {
                            map[rk].sessionCount += 1;
                        }
                    }
                });
            }
        });

        order.forEach(rk => {
            const r = map[rk];
            const denom = Math.max(r.tested, r.correct + r.misses);
            if (denom > 0) {
                r.accuracy = Math.round((r.correct / denom) * 100);
                if (r.tested >= 3 && r.accuracy >= 80) {
                    r.cleared = true;
                }
            }
        });

        return map;
    }

    function countDistinctRowsInSession(s) {
        if (!s || typeof s !== 'object') return 0;
        if (s.rowStats && typeof s.rowStats === 'object') {
            const testedKeys = Object.keys(s.rowStats).filter(rk => {
                const rs = s.rowStats[rk];
                return rs && (Number(rs.tested) || 0) > 0;
            });
            if (testedKeys.length > 0) return testedKeys.length;
        }
        if (s.settings && Array.isArray(s.settings.selectedRows)) {
            return s.settings.selectedRows.length;
        }
        return 0;
    }

    function createLocalStorageAdapter() {
        return {
            load(key) {
                try {
                    if (typeof root.localStorage === 'undefined') return null;
                    const str = root.localStorage.getItem(key);
                    return str ? JSON.parse(str) : null;
                } catch (e) {
                    console.warn('ProgressManager localStorage load error:', e);
                    return null;
                }
            },
            save(key, data) {
                try {
                    if (typeof root.localStorage === 'undefined') return;
                    root.localStorage.setItem(key, JSON.stringify(data));
                } catch (e) {
                    console.warn('ProgressManager localStorage save error:', e);
                }
            },
            clear(key) {
                try {
                    if (typeof root.localStorage === 'undefined') return;
                    root.localStorage.removeItem(key);
                } catch (e) {
                    console.warn('ProgressManager localStorage clear error:', e);
                }
            }
        };
    }

    function makeTs(daysAgo, hoursAgo) {
        const day = 24 * 60 * 60 * 1000;
        return new Date(Date.now() - daysAgo * day - (hoursAgo || 0) * 3600000).toISOString();
    }

    const ALL_50ON_KANA = [
        'あ','い','う','え','お',
        'か','き','く','け','こ',
        'さ','し','す','せ','そ',
        'た','ち','つ','て','と',
        'な','に','ぬ','ね','の',
        'は','ひ','ふ','へ','ほ',
        'ま','み','む','め','も',
        'や','ゆ','よ',
        'ら','り','る','れ','ろ',
        'わ','を','ん'
    ];
    const ALL_URA_KANA = [
        'が','ぎ','ぐ','げ','ご',
        'ざ','じ','ず','ぜ','ぞ',
        'だ','ぢ','づ','で','ど',
        'ば','び','ぶ','べ','ぼ',
        'ぱ','ぴ','ぷ','ぺ','ぽ',
        'きゃ','きゅ','きょ','しゃ','しゅ','しょ','ちゃ','ちゅ','ちょ',
        'にゃ','にゅ','にょ','ひゃ','ひゅ','ひょ','みゃ','みゅ','みょ','りゃ','りゅ','りょ',
        'ぎゃ','ぎゅ','ぎょ','じゃ','じゅ','じょ','びゃ','びゅ','びょ','ぴゃ','ぴゅ','ぴょ'
    ];

    function buildSamplePresetData(presetId, userId) {
        const data = createEmptyData(userId || 'local-default');
        data.samplePresetId = presetId;
        data.settings.advancementMode = 'auto';

        if (presetId === 'beginner') {
            data.profileName = 'ゆい（テスト）';
            data.steps.abc_b.memo = '5問・10問の分割積み上げで26文字クリア！BとDも定着。';
            data.steps.abc_read.memo = 'C/S・G/Jの音を次回いっしょに確認。';
            data.sessions = [
                {
                    id: 'bg_1', stepId: 'abc_b', timestamp: makeTs(5, 2),
                    totalQuestions: 5, clearCount: 3, firstTryCorrect: 3, accuracy: 60,
                    score: null, maxCombo: null, missCount: 2, thruCount: 0, durationSec: 52,
                    settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                    itemsTested: ['A','B','D','E','G'],
                    itemMistakes: { B: 1, D: 1 }, rowStats: null, vowelStats: null
                },
                {
                    id: 'bg_2', stepId: 'abc_b', timestamp: makeTs(3, 1),
                    totalQuestions: 10, clearCount: 7, firstTryCorrect: 7, accuracy: 70,
                    score: null, maxCombo: null, missCount: 4, thruCount: 0, durationSec: 94,
                    settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                    itemsTested: ['B','C','D','F','G','H','I','J','K','L'],
                    itemMistakes: { C: 1, G: 2, J: 1 }, rowStats: null, vowelStats: null
                },
                {
                    id: 'bg_3', stepId: 'abc_b', timestamp: makeTs(1, 3),
                    totalQuestions: 10, clearCount: 8, firstTryCorrect: 8, accuracy: 80,
                    score: null, maxCombo: null, missCount: 2, thruCount: 0, durationSec: 81,
                    settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                    itemsTested: ['B','C','D','G','J','M','N','O','P','Q'],
                    itemMistakes: { G: 1, J: 1 }, rowStats: null, vowelStats: null
                },
                {
                    id: 'bg_4', stepId: 'abc_b', timestamp: makeTs(0, 3),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 42,
                    settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                    itemsTested: ['G','J','R','S','T'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'bg_5', stepId: 'abc_b', timestamp: makeTs(0, 2.5),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 39,
                    settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                    itemsTested: ['U','V','W','X','Y'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'bg_6', stepId: 'abc_b', timestamp: makeTs(0, 2),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 37,
                    settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                    itemsTested: ['Z','B','D','G','J'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'bg_7', stepId: 'abc_read', timestamp: makeTs(0, 1),
                    totalQuestions: 10, clearCount: 6, firstTryCorrect: 6, accuracy: 60,
                    score: null, maxCombo: null, missCount: 5, thruCount: 0, durationSec: 88,
                    settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                    itemsTested: ['A','B','C','D','G','J','L','M','N','S'],
                    itemMistakes: { C: 2, S: 1, G: 1, J: 1 }, rowStats: null, vowelStats: null
                }
            ];
            data.steps.abc_b.played = true; data.steps.abc_b.playCount = 6; data.steps.abc_b.clearCount = 6; data.steps.abc_b.allChars = true; data.steps.abc_b.lastPlayedAt = makeTs(0, 2);
            data.steps.abc_read.played = true; data.steps.abc_read.playCount = 1; data.steps.abc_read.clearCount = 1; data.steps.abc_read.lastPlayedAt = makeTs(0, 1);
            return data;
        }

        if (presetId === 'romaji') {
            data.profileName = 'はな（テスト）';
            data.steps.abc_b.manualPassed = true; data.steps.abc_b.manualPassedAt = makeTs(11);
            data.steps.abc_read.manualPassed = true; data.steps.abc_read.manualPassedAt = makeTs(10);
            data.steps.abc_s.manualPassed = true; data.steps.abc_s.manualPassedAt = makeTs(9);
            data.steps.abc_upper.manualPassed = true; data.steps.abc_upper.manualPassedAt = makeTs(8);
            data.steps.roman0.manualPassed = true; data.steps.roman0.manualPassedAt = makeTs(5);
            data.steps.roman_puzzle.manualPassed = true; data.steps.roman_puzzle.manualPassedAt = makeTs(4);
            data.steps.roman0.memo = '50音10行ぜんぶクリア！ひみつの「うら・つなぎ」が出現。ヘボン式にも挑戦中。';
            data.steps.roman_puzzle.memo = '3ジャンルクリア！ヘボン式の「いちご」「すし」「ふね」もよくできています。';
            data.steps.roman1.memo = 'ノーミスモードも体験。母音UとOのキー位置を「ゆっくり」で再確認。';
            data.steps.roman2.memo = 'あ・か行はOK！次回はさ行だけ絞って練習予定。';

            data.sessions = [
                {
                    id: 'rm_1', stepId: 'abc_b', timestamp: makeTs(11, 2),
                    totalQuestions: 26, clearCount: 25, firstTryCorrect: 25, accuracy: 96,
                    score: null, maxCombo: null, missCount: 1, thruCount: 0, durationSec: 138,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: { Q: 1 }, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_1b', stepId: 'abc_b', timestamp: makeTs(11, 1),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 34,
                    settings: { voiceMode: 'en', questionCount: 5, questionOrder: 'weak_first' },
                    itemsTested: ['Q','A','E','I','O'], itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_2', stepId: 'abc_read', timestamp: makeTs(10, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 118,
                    settings: { voiceMode: 'ja', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_3', stepId: 'abc_s', timestamp: makeTs(9, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 132,
                    settings: { voiceMode: 'ja', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_4', stepId: 'abc_upper', timestamp: makeTs(8, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 129,
                    settings: { voiceMode: 'ja', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_5', stepId: 'roman0', timestamp: makeTs(6, 1),
                    totalQuestions: 20, clearCount: 20, firstTryCorrect: 19, accuracy: 95,
                    score: 2640, maxCombo: 12, missCount: 1, thruCount: 0, durationSec: 136,
                    settings: { mode: 'step', hint: true, questionCount: 20, selectedRows: ['a','ka','sa','ta','na'], romajiStyle: 'kunrei' },
                    itemsTested: ['あ','い','う','え','か','き','く','け','さ','し','す','せ','そ','た','ち','つ','て','な','に','ぬ'],
                    itemMistakes: { 'し(S)': 1 },
                    rowStats: { a:{tested:4,correct:4,misses:0}, ka:{tested:4,correct:4,misses:0}, sa:{tested:5,correct:4,misses:1}, ta:{tested:4,correct:4,misses:0}, na:{tested:3,correct:3,misses:0} },
                    vowelStats: null
                },
                {
                    id: 'rm_6', stepId: 'roman0', timestamp: makeTs(5, 1),
                    totalQuestions: 20, clearCount: 20, firstTryCorrect: 19, accuracy: 95,
                    score: 3680, maxCombo: 13, missCount: 1, thruCount: 0, durationSec: 142,
                    settings: { mode: 'random', hint: false, questionCount: 20, selectedRows: ['ha','ma','ya','ra','wa'], romajiStyle: 'hepburn' },
                    itemsTested: ['は','ひ','ふ','へ','ほ','ま','み','む','め','や','ゆ','よ','ら','り','る','れ','ろ','わ','を','ん'],
                    itemMistakes: { 'ふ(F)': 1 },
                    rowStats: { ha:{tested:5,correct:4,misses:1}, ma:{tested:4,correct:4,misses:0}, ya:{tested:3,correct:3,misses:0}, ra:{tested:5,correct:5,misses:0}, wa:{tested:3,correct:3,misses:0} },
                    vowelStats: null
                },
                {
                    id: 'rm_7', stepId: 'roman_puzzle', timestamp: makeTs(4, 3),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 126,
                    settings: { genre: 'animal', spellHint: true, guideGlow: true, shortestCount: 3, romajiStyle: 'kunrei' },
                    itemsTested: ['ねこ','いぬ','さる','くま','うさぎ'], itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_8', stepId: 'roman_puzzle', timestamp: makeTs(4, 2),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 4, accuracy: 83,
                    score: null, maxCombo: null, missCount: 1, thruCount: 0, durationSec: 148,
                    settings: { genre: 'food', spellHint: true, guideGlow: true, shortestCount: 2, romajiStyle: 'hepburn' },
                    itemsTested: ['りんご','すいか','いちご','すし','たまご'], itemMistakes: { 'いちご': 1 }, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_8b', stepId: 'roman_puzzle', timestamp: makeTs(4, 1),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 134,
                    settings: { genre: 'vehicle', spellHint: true, guideGlow: true, shortestCount: 4, romajiStyle: 'hepburn' },
                    itemsTested: ['くるま','ふね','ばす','ひこうき','とらっく'], itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'rm_9', stepId: 'roman1', timestamp: makeTs(3, 1),
                    totalQuestions: 17, clearCount: 14, firstTryCorrect: 14, accuracy: 82,
                    score: 1850, maxCombo: 6, missCount: 2, thruCount: 1, durationSec: 60,
                    settings: { speed: 'slow', mode: 'time', time: 60, romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O'], itemMistakes: { U: 2, O: 1 }, rowStats: null,
                    vowelStats: { A:{total:4,misses:0}, I:{total:3,misses:0}, U:{total:4,misses:2}, E:{total:3,misses:0}, O:{total:3,misses:1} }
                },
                {
                    id: 'rm_10', stepId: 'roman1', timestamp: makeTs(2, 1),
                    totalQuestions: 10, clearCount: 9, firstTryCorrect: 9, accuracy: 90,
                    score: 1340, maxCombo: 9, missCount: 1, thruCount: 0, durationSec: 28,
                    settings: { speed: 'normal', mode: 'nomiss', time: 60, romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O'], itemMistakes: { U: 1 }, rowStats: null,
                    vowelStats: { A:{total:2,misses:0}, I:{total:2,misses:0}, U:{total:2,misses:1}, E:{total:2,misses:0}, O:{total:2,misses:0} }
                },
                {
                    id: 'rm_11', stepId: 'roman2', timestamp: makeTs(1, 1),
                    totalQuestions: 16, clearCount: 11, firstTryCorrect: 11, accuracy: 69,
                    score: 1920, maxCombo: 4, missCount: 4, thruCount: 1, durationSec: 60,
                    settings: { speed: 'normal', mode: 'time', time: 60, selectedRows: ['a','ka','sa','ta'], romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O','K','S','T'], itemMistakes: { S: 3, U: 2 },
                    rowStats: { a:{tested:4,correct:4,misses:0}, ka:{tested:4,correct:4,misses:0}, sa:{tested:4,correct:1,misses:3}, ta:{tested:4,correct:2,misses:2} },
                    vowelStats: { A:{total:4,success:4}, I:{total:3,success:3}, U:{total:4,success:2}, E:{total:2,success:2}, O:{total:3,success:2} }
                },
                {
                    id: 'rm_12', stepId: 'roman2', timestamp: makeTs(0, 1),
                    totalQuestions: 14, clearCount: 10, firstTryCorrect: 10, accuracy: 71,
                    score: 2110, maxCombo: 5, missCount: 3, thruCount: 1, durationSec: 60,
                    settings: { speed: 'normal', mode: 'time', time: 60, selectedRows: ['sa','ta'], romajiStyle: 'hepburn' },
                    itemsTested: ['A','I','U','E','O','S','H','T'], itemMistakes: { S: 2, H: 1, U: 1, O: 1 },
                    rowStats: { sa:{tested:6,correct:3,misses:3}, ta:{tested:4,correct:3,misses:1} },
                    vowelStats: { A:{total:2,success:2}, I:{total:2,success:2}, U:{total:2,success:1}, E:{total:2,success:2}, O:{total:2,success:1} }
                }
            ];
            data.steps.abc_b.played = true; data.steps.abc_b.playCount = 2; data.steps.abc_b.clearCount = 2; data.steps.abc_b.allChars = true; data.steps.abc_b.lastPlayedAt = makeTs(11, 1);
            data.steps.abc_read.played = true; data.steps.abc_read.playCount = 1; data.steps.abc_read.clearCount = 1; data.steps.abc_read.allChars = true; data.steps.abc_read.perfect = true; data.steps.abc_read.lastPlayedAt = makeTs(10, 1);
            data.steps.abc_s.played = true; data.steps.abc_s.playCount = 1; data.steps.abc_s.clearCount = 1; data.steps.abc_s.allChars = true; data.steps.abc_s.perfect = true; data.steps.abc_s.lastPlayedAt = makeTs(9, 1);
            data.steps.abc_upper.played = true; data.steps.abc_upper.playCount = 1; data.steps.abc_upper.clearCount = 1; data.steps.abc_upper.allChars = true; data.steps.abc_upper.perfect = true; data.steps.abc_upper.lastPlayedAt = makeTs(8, 1);
            data.steps.roman0.played = true; data.steps.roman0.playCount = 2; data.steps.roman0.clearCount = 2; data.steps.roman0.allChars = true; data.steps.roman0.lastPlayedAt = makeTs(5, 1);
            data.steps.roman_puzzle.played = true; data.steps.roman_puzzle.playCount = 3; data.steps.roman_puzzle.clearCount = 3; data.steps.roman_puzzle.perfect = false; data.steps.roman_puzzle.lastPlayedAt = makeTs(4, 1);
            data.steps.roman1.played = true; data.steps.roman1.playCount = 2; data.steps.roman1.clearCount = 2; data.steps.roman1.lastPlayedAt = makeTs(2, 1);
            data.steps.roman2.played = true; data.steps.roman2.playCount = 2; data.steps.roman2.clearCount = 2; data.steps.roman2.lastPlayedAt = makeTs(0, 1);
            return data;
        }

        if (presetId === 'master') {
            data.profileName = 'そら（テスト）';
            STEP_ORDER.forEach((id, idx) => {
                data.steps[id].played = true;
                data.steps[id].allChars = true;
                data.steps[id].perfect = ['abc_b', 'abc_read', 'abc_s', 'abc_upper', 'roman_puzzle'].includes(id);
                data.steps[id].playCount = id === 'roman_puzzle' ? 4 : 2;
                data.steps[id].clearCount = id === 'roman_puzzle' ? 4 : 2;
                data.steps[id].manualPassed = true;
                data.steps[id].manualPassedAt = makeTs(10 - idx);
                data.steps[id].lastPlayedAt = makeTs(Math.max(0, 7 - idx), 1);
            });
            data.steps.roman2.playCount = 2; data.steps.roman2.clearCount = 2;
            data.steps.roman0.playCount = 1; data.steps.roman0.clearCount = 1;
            data.steps.roman1.playCount = 1; data.steps.roman1.clearCount = 1;
            data.steps.abc_read.playCount = 1; data.steps.abc_read.clearCount = 1;
            data.steps.abc_s.playCount = 1; data.steps.abc_s.clearCount = 1;
            data.steps.abc_upper.playCount = 1; data.steps.abc_upper.clearCount = 1;
            data.steps.roman2.memo = '全10行クリア！スピード「はやい」30秒で100%（60秒ノーミスでパーフェクト）。';
            data.steps.roman_puzzle.memo = '4ジャンル制覇！全ジャンル10問ノーミス達成（残り「がっこう」）。';
            data.sessions = [
                {
                    id: 'ms_1', stepId: 'abc_b', timestamp: makeTs(9, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 120,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_2', stepId: 'abc_b', timestamp: makeTs(8, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 102,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'random' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_3', stepId: 'abc_read', timestamp: makeTs(7, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 98,
                    settings: { voiceMode: 'ja', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_4', stepId: 'abc_s', timestamp: makeTs(6, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 145,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_5', stepId: 'abc_upper', timestamp: makeTs(5, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 140,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_6', stepId: 'roman0', timestamp: makeTs(4, 1),
                    totalQuestions: 20, clearCount: 20, firstTryCorrect: 19, accuracy: 95,
                    score: 4120, maxCombo: 18, missCount: 1, thruCount: 0, durationSec: 126,
                    settings: { mode: 'random', hint: false, questionCount: 20, selectedRows: ROW_ORDER.slice(), romajiStyle: 'kunrei' },
                    itemsTested: ['あ','い','か','き','さ','す','た','て','な','の','は','ほ','ま','み','や','よ','ら','る','わ','ん'],
                    itemMistakes: { 'ん(N)': 1 },
                    rowStats: { a:{tested:2,correct:2,misses:0}, ka:{tested:2,correct:2,misses:0}, sa:{tested:2,correct:2,misses:0}, ta:{tested:2,correct:2,misses:0}, na:{tested:2,correct:2,misses:0}, ha:{tested:2,correct:2,misses:0}, ma:{tested:2,correct:2,misses:0}, ya:{tested:2,correct:2,misses:0}, ra:{tested:2,correct:2,misses:0}, wa:{tested:2,correct:1,misses:1} },
                    vowelStats: null
                },
                {
                    id: 'ms_7a', stepId: 'roman_puzzle', timestamp: makeTs(3, 4),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 104,
                    settings: { genre: 'animal', spellHint: true, guideGlow: true, shortestCount: 4, romajiStyle: 'kunrei' },
                    itemsTested: ['ねこ','いぬ','とら','くま','ぺんぎん'], itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_7b', stepId: 'roman_puzzle', timestamp: makeTs(3, 3),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 112,
                    settings: { genre: 'food', spellHint: true, guideGlow: true, shortestCount: 4, romajiStyle: 'kunrei' },
                    itemsTested: ['りんご','めろん','ばなな','くり','みかん'], itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_7c', stepId: 'roman_puzzle', timestamp: makeTs(3, 2),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 118,
                    settings: { genre: 'vehicle', spellHint: false, guideGlow: true, shortestCount: 5, romajiStyle: 'hepburn' },
                    itemsTested: ['くるま','ふね','ばいく','よっと','そり'], itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_7d', stepId: 'roman_puzzle', timestamp: makeTs(3, 1),
                    totalQuestions: 10, clearCount: 10, firstTryCorrect: 10, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 184,
                    settings: { genre: 'all', spellHint: false, guideGlow: false, shortestCount: 8, romajiStyle: 'hepburn' },
                    itemsTested: ['ねこ','うさぎ','りんご','すし','くるま','ろけっと','ふね','えんぴつ','がっこう','ぴあの'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ms_8', stepId: 'roman1', timestamp: makeTs(2, 1),
                    totalQuestions: 23, clearCount: 22, firstTryCorrect: 22, accuracy: 96,
                    score: 4210, maxCombo: 15, missCount: 1, thruCount: 0, durationSec: 60,
                    settings: { speed: 'fast', mode: 'time', time: 60, romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O'], itemMistakes: { E: 1 }, rowStats: null,
                    vowelStats: { A:{total:5,misses:0}, I:{total:5,misses:0}, U:{total:4,misses:0}, E:{total:5,misses:1}, O:{total:4,misses:0} }
                },
                {
                    id: 'ms_9', stepId: 'roman2', timestamp: makeTs(1, 1),
                    totalQuestions: 28, clearCount: 25, firstTryCorrect: 25, accuracy: 89,
                    score: 6820, maxCombo: 14, missCount: 2, thruCount: 1, durationSec: 60,
                    settings: { speed: 'fast', mode: 'time', time: 60, selectedRows: ['a','ka','sa','ta','na'], romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O','K','S','T','N'], itemMistakes: { N: 1, U: 1 },
                    rowStats: { a:{tested:6,correct:6,misses:0}, ka:{tested:5,correct:5,misses:0}, sa:{tested:5,correct:4,misses:1}, ta:{tested:5,correct:5,misses:0}, na:{tested:4,correct:4,misses:0} },
                    vowelStats: { A:{total:6,success:6}, I:{total:5,success:5}, U:{total:6,success:5}, E:{total:5,success:5}, O:{total:6,success:5} }
                },
                {
                    id: 'ms_10', stepId: 'roman2', timestamp: makeTs(0, 1),
                    totalQuestions: 16, clearCount: 16, firstTryCorrect: 16, accuracy: 100,
                    score: 5240, maxCombo: 16, missCount: 0, thruCount: 0, durationSec: 30,
                    settings: { speed: 'fast', mode: 'time', time: 30, selectedRows: ROW_ORDER.slice(), romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O','K','S','T','N','H','M','Y','R','W'], itemMistakes: {},
                    rowStats: { a:{tested:2,correct:2,misses:0}, ka:{tested:2,correct:2,misses:0}, sa:{tested:2,correct:2,misses:0}, ta:{tested:2,correct:2,misses:0}, na:{tested:1,correct:1,misses:0}, ha:{tested:2,correct:2,misses:0}, ma:{tested:1,correct:1,misses:0}, ya:{tested:1,correct:1,misses:0}, ra:{tested:2,correct:2,misses:0}, wa:{tested:1,correct:1,misses:0} },
                    vowelStats: { A:{total:4,success:4}, I:{total:3,success:3}, U:{total:3,success:3}, E:{total:3,success:3}, O:{total:3,success:3} }
                },
                {
                    id: 'ms_ura_1', stepId: URA_STEP_ID, timestamp: makeTs(0, 0.8),
                    totalQuestions: 20, clearCount: 20, firstTryCorrect: 18, accuracy: 91,
                    score: 2850, maxCombo: 11, missCount: 2, thruCount: 0, durationSec: 108,
                    settings: { mode: 'random', hint: true, questionCount: 20, selectedRows: ['ga','za','da','ba','pa'], romajiStyle: 'kunrei' },
                    itemsTested: ['が','ぎ','ぐ','げ','ざ','じ','ず','ぜ','だ','ぢ','づ','で','ば','び','ぶ','べ','ぱ','ぴ','ぷ','ぺ'],
                    itemMistakes: { 'ぢ(D)': 1, 'づ(D)': 1 },
                    rowStats: { ga:{tested:4,correct:4,misses:0}, za:{tested:4,correct:4,misses:0}, da:{tested:4,correct:2,misses:2}, ba:{tested:4,correct:4,misses:0}, pa:{tested:4,correct:4,misses:0} },
                    vowelStats: null
                },
                {
                    id: 'ms_ura_2', stepId: URA_STEP_ID, timestamp: makeTs(0, 0.5),
                    totalQuestions: 9, clearCount: 9, firstTryCorrect: 8, accuracy: 89,
                    score: 1680, maxCombo: 6, missCount: 1, thruCount: 0, durationSec: 64,
                    settings: { mode: 'step', hint: true, questionCount: 9, selectedRows: ['yoon1'], romajiStyle: 'hepburn' },
                    itemsTested: ['きゃ','きゅ','きょ','しゃ','しゅ','しょ','ちゃ','ちゅ','ちょ'],
                    itemMistakes: { 'しゃ(H)': 1 },
                    rowStats: { yoon1:{tested:9,correct:8,misses:1} },
                    vowelStats: null
                },
                {
                    id: 'ms_ura_m_1', stepId: URA_MASTER_STEP_ID, timestamp: makeTs(0, 0.3),
                    totalQuestions: 22, clearCount: 20, firstTryCorrect: 20, accuracy: 91,
                    score: 4120, maxCombo: 12, missCount: 2, thruCount: 0, durationSec: 30,
                    settings: { speed: 'normal', mode: 'time', time: 30, selectedRows: ['ga','za','da','ba','pa','yoon1'], romajiStyle: 'hepburn' },
                    itemsTested: ['A','I','U','E','O','G','Z','D','B','P','K','S','C','H','Y'],
                    itemMistakes: { H: 1, D: 1 },
                    rowStats: { ga:{tested:3,correct:3,misses:0}, za:{tested:3,correct:3,misses:0}, da:{tested:5,correct:4,misses:1}, ba:{tested:3,correct:3,misses:0}, pa:{tested:3,correct:3,misses:0}, yoon1:{tested:5,correct:4,misses:1} },
                    vowelStats: { A:{total:5,success:5}, I:{total:4,success:4}, U:{total:4,success:4}, E:{total:3,success:3}, O:{total:4,success:4} }
                }
            ];
            data.extras[URA_STEP_ID].played = true;
            data.extras[URA_STEP_ID].playCount = 2;
            data.extras[URA_STEP_ID].clearCount = 2;
            data.extras[URA_STEP_ID].lastPlayedAt = makeTs(0, 0.5);
            data.extras[URA_STEP_ID].memo = '濁音・半濁音・きゃ/しゃ/ちゃ合格！だ行の「ぢ/づ」を少し確認中。';
            data.extras[URA_MASTER_STEP_ID].played = true;
            data.extras[URA_MASTER_STEP_ID].playCount = 1;
            data.extras[URA_MASTER_STEP_ID].clearCount = 1;
            data.extras[URA_MASTER_STEP_ID].lastPlayedAt = makeTs(0, 0.3);
            data.extras[URA_MASTER_STEP_ID].memo = '6グループで練習中（全8グループ選択＋80%以上で合格）。';
            return data;
        }

        if (presetId === 'all_perfect') {
            data.profileName = 'れお（テスト）';
            STEP_ORDER.forEach((id, idx) => {
                data.steps[id].played = true;
                data.steps[id].allChars = true;
                data.steps[id].perfect = true;
                data.steps[id].playCount = id === 'roman_puzzle' ? 5 : 1;
                data.steps[id].clearCount = id === 'roman_puzzle' ? 5 : 1;
                data.steps[id].manualPassed = true;
                data.steps[id].manualPassedAt = makeTs(8 - idx);
                data.steps[id].lastPlayedAt = makeTs(Math.max(0, 7 - idx), 1);
            });
            data.steps.roman0.memo = '全50音46文字をヒントOFFノーミスで完全制覇！';
            data.steps.roman_puzzle.memo = '全5ジャンル制覇！全ジャンル10問もおてほんOFFノーミス達成！';
            data.steps.roman2.memo = '全8段すべて全範囲ノーミス達成！レインボーマスター！';
            data.sessions = [
                {
                    id: 'ap_1', stepId: 'abc_b', timestamp: makeTs(7, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 96,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_2', stepId: 'abc_read', timestamp: makeTs(6, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 92,
                    settings: { voiceMode: 'ja', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_3', stepId: 'abc_s', timestamp: makeTs(5, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 128,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_4', stepId: 'abc_upper', timestamp: makeTs(4, 1),
                    totalQuestions: 26, clearCount: 26, firstTryCorrect: 26, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 125,
                    settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'weak_first' },
                    itemsTested: ALPHABET.slice(), itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_5', stepId: 'roman0', timestamp: makeTs(3, 1),
                    totalQuestions: 46, clearCount: 46, firstTryCorrect: 46, accuracy: 100,
                    score: 9850, maxCombo: 46, missCount: 0, thruCount: 0, durationSec: 210,
                    settings: { mode: 'random', hint: false, questionCount: 46, selectedRows: ROW_ORDER.slice(), romajiStyle: 'kunrei' },
                    itemsTested: ALL_50ON_KANA.slice(),
                    itemMistakes: {},
                    rowStats: { a:{tested:5,correct:5,misses:0}, ka:{tested:5,correct:5,misses:0}, sa:{tested:5,correct:5,misses:0}, ta:{tested:5,correct:5,misses:0}, na:{tested:5,correct:5,misses:0}, ha:{tested:5,correct:5,misses:0}, ma:{tested:5,correct:5,misses:0}, ya:{tested:3,correct:3,misses:0}, ra:{tested:5,correct:5,misses:0}, wa:{tested:3,correct:3,misses:0} },
                    vowelStats: null
                },
                {
                    id: 'ap_6a', stepId: 'roman_puzzle', timestamp: makeTs(2, 5),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 88,
                    settings: { genre: 'animal', spellHint: false, guideGlow: false, shortestCount: 5, romajiStyle: 'kunrei' },
                    itemsTested: ['ねこ','いぬ','とら','ぱんだ','うさぎ'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_6b', stepId: 'roman_puzzle', timestamp: makeTs(2, 4),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 92,
                    settings: { genre: 'food', spellHint: false, guideGlow: false, shortestCount: 5, romajiStyle: 'hepburn' },
                    itemsTested: ['りんご','すいか','いちご','すし','みかん'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_6c', stepId: 'roman_puzzle', timestamp: makeTs(2, 3),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 96,
                    settings: { genre: 'vehicle', spellHint: false, guideGlow: false, shortestCount: 5, romajiStyle: 'hepburn' },
                    itemsTested: ['くるま','ふね','ろけっと','ひこうき','とらっく'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_6d', stepId: 'roman_puzzle', timestamp: makeTs(2, 2),
                    totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 94,
                    settings: { genre: 'school', spellHint: false, guideGlow: false, shortestCount: 5, romajiStyle: 'hepburn' },
                    itemsTested: ['えんぴつ','がっこう','かばん','とけい','ぴあの'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_6e', stepId: 'roman_puzzle', timestamp: makeTs(2, 1),
                    totalQuestions: 10, clearCount: 10, firstTryCorrect: 10, accuracy: 100,
                    score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 162,
                    settings: { genre: 'all', spellHint: false, guideGlow: false, shortestCount: 10, romajiStyle: 'hepburn' },
                    itemsTested: ['ねこ','ぺんぎん','すし','いちご','ふね','ろけっと','えんぴつ','がっこう','とけい','はさみ'],
                    itemMistakes: {}, rowStats: null, vowelStats: null
                },
                {
                    id: 'ap_7', stepId: 'roman1', timestamp: makeTs(1, 1),
                    totalQuestions: 24, clearCount: 24, firstTryCorrect: 24, accuracy: 100,
                    score: 4860, maxCombo: 24, missCount: 0, thruCount: 0, durationSec: 60,
                    settings: { speed: 'fast', mode: 'time', time: 60, romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O'], itemMistakes: {}, rowStats: null,
                    vowelStats: { A:{total:5,misses:0}, I:{total:5,misses:0}, U:{total:5,misses:0}, E:{total:5,misses:0}, O:{total:4,misses:0} }
                },
                {
                    id: 'ap_8', stepId: 'roman2', timestamp: makeTs(0, 1),
                    totalQuestions: 30, clearCount: 30, firstTryCorrect: 30, accuracy: 100,
                    score: 9150, maxCombo: 30, missCount: 0, thruCount: 0, durationSec: 60,
                    settings: { speed: 'fast', mode: 'time', time: 60, selectedRows: ROW_ORDER.slice(), romajiStyle: 'kunrei' },
                    itemsTested: ['A','I','U','E','O','K','S','T','N','H','M','Y','R','W'],
                    itemMistakes: {},
                    rowStats: { a:{tested:3,correct:3,misses:0}, ka:{tested:3,correct:3,misses:0}, sa:{tested:3,correct:3,misses:0}, ta:{tested:3,correct:3,misses:0}, na:{tested:3,correct:3,misses:0}, ha:{tested:3,correct:3,misses:0}, ma:{tested:3,correct:3,misses:0}, ya:{tested:3,correct:3,misses:0}, ra:{tested:3,correct:3,misses:0}, wa:{tested:3,correct:3,misses:0} },
                    vowelStats: { A:{total:6,success:6}, I:{total:6,success:6}, U:{total:6,success:6}, E:{total:6,success:6}, O:{total:6,success:6} }
                },
                {
                    id: 'ap_ura_1', stepId: URA_STEP_ID, timestamp: makeTs(0, 0.6),
                    totalQuestions: 58, clearCount: 58, firstTryCorrect: 58, accuracy: 100,
                    score: 14800, maxCombo: 58, missCount: 0, thruCount: 0, durationSec: 268,
                    settings: { mode: 'random', hint: false, questionCount: 58, selectedRows: URA_ROW_ORDER.slice(), romajiStyle: 'kunrei' },
                    itemsTested: ALL_URA_KANA.slice(),
                    itemMistakes: {},
                    rowStats: { ga:{tested:5,correct:5,misses:0}, za:{tested:5,correct:5,misses:0}, da:{tested:5,correct:5,misses:0}, ba:{tested:5,correct:5,misses:0}, pa:{tested:5,correct:5,misses:0}, yoon1:{tested:9,correct:9,misses:0}, yoon2:{tested:12,correct:12,misses:0}, yoon3:{tested:12,correct:12,misses:0} },
                    vowelStats: null
                },
                {
                    id: 'ap_ura_2', stepId: URA_STEP_ID, timestamp: makeTs(0, 0.4),
                    totalQuestions: 20, clearCount: 20, firstTryCorrect: 20, accuracy: 100,
                    score: 5120, maxCombo: 20, missCount: 0, thruCount: 0, durationSec: 94,
                    settings: { mode: 'random', hint: false, questionCount: 20, selectedRows: URA_ROW_ORDER.slice(), romajiStyle: 'hepburn' },
                    itemsTested: ['が','ぎ','ざ','じ','だ','ぢ','ば','び','ぱ','ぴ','きゃ','しゃ','ちゃ','にゃ','ひゃ','みゃ','りゃ','ぎゃ','じゃ','ぴゃ'],
                    itemMistakes: {},
                    rowStats: { ga:{tested:2,correct:2,misses:0}, za:{tested:2,correct:2,misses:0}, da:{tested:2,correct:2,misses:0}, ba:{tested:2,correct:2,misses:0}, pa:{tested:2,correct:2,misses:0}, yoon1:{tested:3,correct:3,misses:0}, yoon2:{tested:4,correct:4,misses:0}, yoon3:{tested:3,correct:3,misses:0} },
                    vowelStats: null
                },
                {
                    id: 'ap_ura_m_1', stepId: URA_MASTER_STEP_ID, timestamp: makeTs(0, 0.2),
                    totalQuestions: 24, clearCount: 24, firstTryCorrect: 24, accuracy: 100,
                    score: 8420, maxCombo: 24, missCount: 0, thruCount: 0, durationSec: 60,
                    settings: { speed: 'fast', mode: 'time', time: 60, selectedRows: URA_ROW_ORDER.slice(), romajiStyle: 'hepburn' },
                    itemsTested: ['A','I','U','E','O','G','Z','D','B','P','K','S','C','H','N','M','R','J','Y'],
                    itemMistakes: {},
                    rowStats: { ga:{tested:3,correct:3,misses:0}, za:{tested:3,correct:3,misses:0}, da:{tested:3,correct:3,misses:0}, ba:{tested:3,correct:3,misses:0}, pa:{tested:3,correct:3,misses:0}, yoon1:{tested:3,correct:3,misses:0}, yoon2:{tested:3,correct:3,misses:0}, yoon3:{tested:3,correct:3,misses:0} },
                    vowelStats: { A:{total:5,success:5}, I:{total:5,success:5}, U:{total:5,success:5}, E:{total:4,success:4}, O:{total:5,success:5} }
                }
            ];
            data.extras[URA_STEP_ID].played = true;
            data.extras[URA_STEP_ID].allChars = true;
            data.extras[URA_STEP_ID].perfect = true;
            data.extras[URA_STEP_ID].playCount = 2;
            data.extras[URA_STEP_ID].clearCount = 2;
            data.extras[URA_STEP_ID].manualPassed = true;
            data.extras[URA_STEP_ID].manualPassedAt = makeTs(0, 0.4);
            data.extras[URA_STEP_ID].lastPlayedAt = makeTs(0, 0.4);
            data.extras[URA_STEP_ID].memo = 'うら・ローマじつなぎも全58音（訓令式＆ヘボン式）ノーミス達成！';
            data.extras[URA_MASTER_STEP_ID].played = true;
            data.extras[URA_MASTER_STEP_ID].allChars = true;
            data.extras[URA_MASTER_STEP_ID].perfect = true;
            data.extras[URA_MASTER_STEP_ID].playCount = 1;
            data.extras[URA_MASTER_STEP_ID].clearCount = 1;
            data.extras[URA_MASTER_STEP_ID].manualPassed = true;
            data.extras[URA_MASTER_STEP_ID].manualPassedAt = makeTs(0, 0.2);
            data.extras[URA_MASTER_STEP_ID].lastPlayedAt = makeTs(0, 0.2);
            data.extras[URA_MASTER_STEP_ID].memo = 'うら・ローマじマスターも全8グループ60秒ノーミス達成（ヘボン式）！';
            return data;
        }

        // Default: 'growing'
        data.samplePresetId = 'growing';
        data.profileName = 'たろう（テスト）';
        data.steps.abc_b.manualPassed = true; data.steps.abc_b.manualPassedAt = makeTs(6);
        data.steps.abc_b.memo = '英語モードにも慣れてきてバッチリ！';
        data.steps.abc_read.manualPassed = true; data.steps.abc_read.manualPassedAt = makeTs(4);
        data.steps.abc_read.memo = '5問ずつの分割積み上げで26文字クリア！Cが克服直後（👍グッド）。';
        data.steps.abc_s.memo = 'b と d は定着！p と q を次回少し確認。';
        data.steps.roman0.manualUnlocked = true; data.steps.roman0.manualUnlockedAt = makeTs(1);
        data.steps.roman_puzzle.manualUnlocked = true; data.steps.roman_puzzle.manualUnlockedAt = makeTs(1);
        data.steps.roman_puzzle.memo = '先取りで個別開放。どうぶつ5問に挑戦！ぱんだ・かめで少し迷いあり。';

        data.sessions = [
            {
                id: 'gr_1', stepId: 'abc_b', timestamp: makeTs(8, 2),
                totalQuestions: 10, clearCount: 6, firstTryCorrect: 6, accuracy: 60,
                score: null, maxCombo: null, missCount: 4, thruCount: 0, durationSec: 78,
                settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                itemsTested: ['A','B','C','D','G','H','J','M','N','S'],
                itemMistakes: { B: 1, D: 1, G: 1, J: 1 }, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_2', stepId: 'abc_b', timestamp: makeTs(6, 2),
                totalQuestions: 26, clearCount: 25, firstTryCorrect: 25, accuracy: 96,
                score: null, maxCombo: null, missCount: 1, thruCount: 0, durationSec: 165,
                settings: { voiceMode: 'en', questionCount: 26, questionOrder: 'random' },
                itemsTested: ALPHABET.slice(), itemMistakes: { Q: 1 }, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_2b', stepId: 'abc_b', timestamp: makeTs(6, 1),
                totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 36,
                settings: { voiceMode: 'en', questionCount: 5, questionOrder: 'weak_first' },
                itemsTested: ['Q','A','E','I','O'], itemMistakes: {}, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_3', stepId: 'abc_read', timestamp: makeTs(5, 2),
                totalQuestions: 10, clearCount: 8, firstTryCorrect: 8, accuracy: 80,
                score: null, maxCombo: null, missCount: 2, thruCount: 0, durationSec: 72,
                settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                itemsTested: ['A','C','E','G','I','J','K','L','S','W'],
                itemMistakes: { C: 1, G: 1 }, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_4a', stepId: 'abc_read', timestamp: makeTs(4, 4),
                totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 38,
                settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                itemsTested: ['C','G','B','D','F'],
                itemMistakes: {}, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_4b', stepId: 'abc_read', timestamp: makeTs(4, 3),
                totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 36,
                settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                itemsTested: ['H','M','N','O','P'],
                itemMistakes: {}, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_4c', stepId: 'abc_read', timestamp: makeTs(4, 2),
                totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 37,
                settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                itemsTested: ['Q','R','T','U','V'],
                itemMistakes: {}, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_4d', stepId: 'abc_read', timestamp: makeTs(4, 1),
                totalQuestions: 5, clearCount: 5, firstTryCorrect: 5, accuracy: 100,
                score: null, maxCombo: null, missCount: 0, thruCount: 0, durationSec: 34,
                settings: { voiceMode: 'ja', questionCount: 5, questionOrder: 'weak_first' },
                itemsTested: ['X','Y','Z','B','D'],
                itemMistakes: {}, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_5', stepId: 'abc_s', timestamp: makeTs(3, 3),
                totalQuestions: 10, clearCount: 8, firstTryCorrect: 8, accuracy: 80,
                score: null, maxCombo: null, missCount: 2, thruCount: 0, durationSec: 108,
                settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                itemsTested: ['A','B','D','E','G','P','Q','R','T','Y'],
                itemMistakes: { P: 1, Q: 1 }, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_6', stepId: 'abc_s', timestamp: makeTs(2, 1),
                totalQuestions: 10, clearCount: 8, firstTryCorrect: 8, accuracy: 80,
                score: null, maxCombo: null, missCount: 3, thruCount: 0, durationSec: 94,
                settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                itemsTested: ['A','B','D','F','G','M','P','Q','R','U'],
                itemMistakes: { P: 1, Q: 2 }, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_7', stepId: 'abc_upper', timestamp: makeTs(1, 2),
                totalQuestions: 10, clearCount: 6, firstTryCorrect: 6, accuracy: 60,
                score: null, maxCombo: null, missCount: 4, thruCount: 0, durationSec: 102,
                settings: { voiceMode: 'ja', questionCount: 10, questionOrder: 'weak_first' },
                itemsTested: ['A','B','D','E','G','I','L','P','Q','R'],
                itemMistakes: { P: 1, Q: 1, L: 1, G: 1 }, rowStats: null, vowelStats: null
            },
            {
                id: 'gr_8', stepId: 'roman0', timestamp: makeTs(0, 2),
                totalQuestions: 10, clearCount: 10, firstTryCorrect: 8, accuracy: 80,
                score: 1240, maxCombo: 5, missCount: 3, thruCount: 0, durationSec: 95,
                settings: { mode: 'step', hint: true, questionCount: 10, selectedRows: ['a','ka','sa'], romajiStyle: 'kunrei' },
                itemsTested: ['あ','い','う','え','お','か','き','く','さ','し'],
                itemMistakes: { 'し(S)': 2, 'く(K)': 1 },
                rowStats: { a:{tested:5,correct:5,misses:0}, ka:{tested:3,correct:2,misses:1}, sa:{tested:2,correct:1,misses:2} },
                vowelStats: null
            },
            {
                id: 'gr_9', stepId: 'roman_puzzle', timestamp: makeTs(0, 1),
                totalQuestions: 5, clearCount: 5, firstTryCorrect: 3, accuracy: 71,
                score: null, maxCombo: null, missCount: 2, thruCount: 0, durationSec: 162,
                settings: { genre: 'animal', spellHint: true, guideGlow: true, shortestCount: 1, romajiStyle: 'kunrei' },
                itemsTested: ['ねこ','いぬ','ぱんだ','うさぎ','かめ'],
                itemMistakes: { 'ぱんだ': 1, 'かめ': 1 }, rowStats: null, vowelStats: null
            }
        ];
        data.steps.abc_b.played = true; data.steps.abc_b.playCount = 3; data.steps.abc_b.clearCount = 3; data.steps.abc_b.allChars = true; data.steps.abc_b.lastPlayedAt = makeTs(6, 1);
        data.steps.abc_read.played = true; data.steps.abc_read.playCount = 5; data.steps.abc_read.clearCount = 5; data.steps.abc_read.allChars = true; data.steps.abc_read.perfect = false; data.steps.abc_read.lastPlayedAt = makeTs(4, 1);
        data.steps.abc_s.played = true; data.steps.abc_s.playCount = 2; data.steps.abc_s.clearCount = 2; data.steps.abc_s.lastPlayedAt = makeTs(2, 1);
        data.steps.abc_upper.played = true; data.steps.abc_upper.playCount = 1; data.steps.abc_upper.clearCount = 1; data.steps.abc_upper.lastPlayedAt = makeTs(1, 2);
        data.steps.roman0.played = true; data.steps.roman0.playCount = 1; data.steps.roman0.clearCount = 1; data.steps.roman0.lastPlayedAt = makeTs(0, 2);
        data.steps.roman_puzzle.played = true; data.steps.roman_puzzle.playCount = 1; data.steps.roman_puzzle.clearCount = 1; data.steps.roman_puzzle.lastPlayedAt = makeTs(0, 1);
        return data;
    }

    const defaultAdapter = createLocalStorageAdapter();
    const target = (typeof ProgressManager !== 'undefined' && ProgressManager) ? ProgressManager : {};

    Object.assign(target, {
        STORAGE_KEY_PREFIX,
        LEGACY_STORAGE_KEY,
        BACKUP_KEY,
        SCHEMA_VERSION,
        CURRICULUM: ACTIVE_CURRICULUM,
        ALPHABET,
        ROW_ORDER,
        ROW_LABELS,
        VOWELS,
        GENRE_LABELS,
        CONFUSION_PAIRS,
        LEARNING_GROUPS,
        STEPS,
        STEP_ORDER,
        ALL_50ON_KANA,
        ALL_URA_KANA,
        URA_STEP_ID,
        URA_PUZZLE_STEP_ID,
        URA_MASTER_STEP_ID,
        URA_ROW_ORDER,
        URA_ROW_LABELS,
        URA_ROW_SHORT_LABELS,
        EX_STEPS,
        EX_STEP_ORDER,
        getAnyStep,
        SAMPLE_PRESETS,

        _userId: 'local-default',
        _storageKey: null,
        _adapter: defaultAdapter,
        _onSave: null,

        configure(options = {}) {
            if (typeof options.userId === 'string' && options.userId.trim()) {
                this._userId = options.userId.trim();
            }
            if (options.storageKey !== undefined) {
                this._storageKey = options.storageKey || null;
            }
            if (options.adapter && typeof options.adapter.load === 'function' && typeof options.adapter.save === 'function') {
                this._adapter = options.adapter;
            }
            if (options.onSave !== undefined) {
                this._onSave = typeof options.onSave === 'function' ? options.onSave : null;
            }
            this._emitChange({ action: 'configure' });
            return this;
        },

        getStorageKey() {
            if (this._storageKey) return this._storageKey;
            if (!this._userId || this._userId === 'local-default') {
                return STORAGE_KEY_PREFIX;
            }
            return `${STORAGE_KEY_PREFIX}:${this._userId}`;
        },

        _migrateLegacyIfNeeded() {
            const legacy = this._adapter.load(LEGACY_STORAGE_KEY);
            if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy.sessions)) return null;
            const migrated = createEmptyData(this._userId);
            let foundAny = false;
            STEP_ORDER.forEach(id => {
                const raw = legacy[id];
                if (raw && typeof raw === 'object') {
                    foundAny = true;
                    migrated.steps[id] = {
                        played: Boolean(raw.played || raw.cleared || (Number(raw.playCount) || 0) > 0),
                        legacyCleared: Boolean(raw.cleared),
                        allChars: Boolean(raw.allChars),
                        perfect: Boolean(raw.perfect),
                        playCount: Math.max(0, Number(raw.playCount) || 0),
                        clearCount: Math.max(0, Number(raw.clearCount) || 0),
                        lastPlayedAt: typeof raw.lastPlayedAt === 'string' ? raw.lastPlayedAt : null,
                        manualPassed: Boolean(raw.cleared),
                        manualPassedAt: raw.cleared ? (raw.lastPlayedAt || null) : null,
                        memo: ''
                    };
                }
            });
            return foundAny ? migrated : null;
        },

        load() {
            const raw = this._adapter.load(this.getStorageKey());
            if (raw) {
                return normalizeData(raw, this._userId);
            }
            if (this._userId === 'local-default' && !this._storageKey) {
                const migrated = this._migrateLegacyIfNeeded();
                if (migrated) return migrated;
            }
            return createEmptyData(this._userId);
        },

        save(data, meta = {}) {
            const normalized = normalizeData(data, this._userId);
            normalized.updatedAt = nowIso();
            this._adapter.save(this.getStorageKey(), normalized);
            if (this._onSave) {
                try {
                    this._onSave(normalized, meta.session || null);
                } catch (e) {
                    console.warn('ProgressManager onSave hook error:', e);
                }
            }
            this._emitChange(meta);
            return normalized;
        },

        _emitChange(detail) {
            try {
                if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
                    root.dispatchEvent(new root.CustomEvent('progressChanged', { detail: detail || {} }));
                }
            } catch (e) {
                // ignore
            }
        },

        // ---- 判定モード / メモ / プロフィール ----
        getAdvancementMode() {
            return this.load().settings.advancementMode || 'auto';
        },

        setAdvancementMode(mode) {
            const next = mode === 'manual' ? 'manual' : 'auto';
            const data = this.load();
            data.settings.advancementMode = next;
            this.save(data, { action: 'advancementMode', mode: next });
            return next;
        },

        setProfileName(name) {
            const data = this.load();
            data.profileName = typeof name === 'string' ? name.trim().slice(0, 40) : '';
            this.save(data, { action: 'profileName' });
            return data.profileName;
        },

        setManualPass(appId, passed) {
            const isExtra = Boolean(EX_STEPS[appId]);
            if (!STEPS[appId] && !isExtra) return false;
            const data = this.load();
            const boolVal = Boolean(passed);
            const bucket = isExtra ? data.extras : data.steps;
            bucket[appId].manualPassed = boolVal;
            bucket[appId].manualPassedAt = boolVal ? nowIso() : null;
            this.save(data, { action: 'manualPass', appId, passed: boolVal });
            return boolVal;
        },

        // ---- グループ段階開放 / 講師による個別開放（合格スタンプとは独立）----
        getStepGroup(appId) {
            return LEARNING_GROUPS.find(g => g.steps.includes(appId)) || null;
        },

        getUnlockMode(dataArg) {
            const data = dataArg || this.load();
            return (data.settings && data.settings.unlockMode === 'free') ? 'free' : 'grouped';
        },

        setUnlockMode(mode) {
            const next = mode === 'free' ? 'free' : 'grouped';
            const data = this.load();
            data.settings.unlockMode = next;
            this.save(data, { action: 'unlockMode', mode: next });
            return next;
        },

        setManualUnlock(appId, unlocked) {
            const isExtra = Boolean(EX_STEPS[appId]);
            if (!STEPS[appId] && !isExtra) return false;
            const data = this.load();
            const boolVal = Boolean(unlocked);
            const bucket = isExtra ? data.extras : data.steps;
            bucket[appId].manualUnlocked = boolVal;
            bucket[appId].manualUnlockedAt = boolVal ? nowIso() : null;
            this.save(data, { action: 'manualUnlock', appId, unlocked: boolVal });
            return boolVal;
        },

        getExtraUnlockInfo(appId, dataArg) {
            const data = dataArg || this.load();
            const meta = (data.extras && data.extras[appId]) || createDefaultStepMeta();
            const manualUnlocked = Boolean(meta.manualUnlocked);
            const roman0Ev = this.evaluateStep('roman0', data);
            const roman2Ev = this.evaluateStep('roman2', data);
            const hasPlayed = Boolean(meta.played || data.sessions.some(s => s.stepId === appId));

            if (appId === URA_PUZZLE_STEP_ID) {
                const ura0Meta = (data.extras && data.extras[URA_STEP_ID]) || createDefaultStepMeta();
                const hasPlayedUra0 = Boolean(ura0Meta.played || data.sessions.some(s => s.stepId === URA_STEP_ID));
                if (hasPlayedUra0) {
                    return { unlocked: true, reason: 'roman0_ura_played', manualUnlocked, autoUnlocked: true };
                }
                if (manualUnlocked) {
                    return { unlocked: true, reason: 'manual', manualUnlocked: true, autoUnlocked: false };
                }
                if (hasPlayed) {
                    return { unlocked: true, reason: 'played', manualUnlocked, autoUnlocked: false };
                }
                return { unlocked: false, reason: 'locked', manualUnlocked: false, autoUnlocked: false };
            }

            if (appId === URA_MASTER_STEP_ID) {
                if (roman2Ev && roman2Ev.effectivePassed) {
                    return { unlocked: true, reason: 'roman2_cleared', manualUnlocked, autoUnlocked: true };
                }
                if (manualUnlocked) {
                    return { unlocked: true, reason: 'manual', manualUnlocked: true, autoUnlocked: false };
                }
                if (hasPlayed) {
                    return { unlocked: true, reason: 'played', manualUnlocked, autoUnlocked: false };
                }
                return { unlocked: false, reason: 'locked', manualUnlocked: false, autoUnlocked: false };
            }

            if (roman0Ev && roman0Ev.clearedRowsCount >= 10) {
                return { unlocked: true, reason: 'roman0_all_rows', manualUnlocked, autoUnlocked: true };
            }
            if (roman2Ev && roman2Ev.effectivePassed) {
                return { unlocked: true, reason: 'roman2_cleared', manualUnlocked, autoUnlocked: true };
            }
            if (manualUnlocked) {
                return { unlocked: true, reason: 'manual', manualUnlocked: true, autoUnlocked: false };
            }
            if (hasPlayed) {
                return { unlocked: true, reason: 'played', manualUnlocked, autoUnlocked: false };
            }
            return { unlocked: false, reason: 'locked', manualUnlocked: false, autoUnlocked: false };
        },

        isExtraUnlocked(appId, dataArg) {
            return this.getExtraUnlockInfo(appId, dataArg).unlocked;
        },

        getUraUnlockInfo(dataArg) {
            return this.getExtraUnlockInfo(URA_STEP_ID, dataArg);
        },

        isUraUnlocked(dataArg) {
            return this.getExtraUnlockInfo(URA_STEP_ID, dataArg).unlocked;
        },

        getUraPuzzleUnlockInfo(dataArg) {
            return this.getExtraUnlockInfo(URA_PUZZLE_STEP_ID, dataArg);
        },

        isUraPuzzleUnlocked(dataArg) {
            return this.getExtraUnlockInfo(URA_PUZZLE_STEP_ID, dataArg).unlocked;
        },

        getUraMasterUnlockInfo(dataArg) {
            return this.getExtraUnlockInfo(URA_MASTER_STEP_ID, dataArg);
        },

        isUraMasterUnlocked(dataArg) {
            return this.getExtraUnlockInfo(URA_MASTER_STEP_ID, dataArg).unlocked;
        },

        setGroupManualUnlock(groupId, unlocked) {
            const group = LEARNING_GROUPS.find(g => g.id === groupId);
            if (!group) return false;
            const data = this.load();
            const boolVal = Boolean(unlocked);
            const ts = boolVal ? nowIso() : null;
            group.steps.forEach(stepId => {
                if (data.steps[stepId]) {
                    data.steps[stepId].manualUnlocked = boolVal;
                    data.steps[stepId].manualUnlockedAt = ts;
                }
            });
            this.save(data, { action: 'groupManualUnlock', groupId, unlocked: boolVal });
            return boolVal;
        },

        getStepUnlockInfo(appId, dataArg) {
            const step = STEPS[appId];
            if (!step) {
                return {
                    unlocked: false,
                    reason: 'locked',
                    manualUnlocked: false,
                    group: null,
                    prereqGroup: null,
                    missingPrereqSteps: [],
                    lockMessageKid: '',
                    lockMessageAdult: ''
                };
            }
            const data = dataArg || this.load();
            const unlockMode = this.getUnlockMode(data);
            const stepMeta = data.steps[appId] || createDefaultStepMeta();
            const manualUnlocked = Boolean(stepMeta.manualUnlocked);
            const group = this.getStepGroup(appId);
            const prereqGroup = (group && group.prereqGroupId)
                ? (LEARNING_GROUPS.find(g => g.id === group.prereqGroupId) || null)
                : null;

            if (unlockMode === 'free') {
                return { unlocked: true, reason: 'free', manualUnlocked, group, prereqGroup: null, missingPrereqSteps: [], lockMessageKid: '', lockMessageAdult: '' };
            }
            if (!prereqGroup) {
                return { unlocked: true, reason: 'initial', manualUnlocked, group, prereqGroup: null, missingPrereqSteps: [], lockMessageKid: '', lockMessageAdult: '' };
            }
            if (manualUnlocked) {
                return { unlocked: true, reason: 'manual', manualUnlocked, group, prereqGroup, missingPrereqSteps: [], lockMessageKid: '', lockMessageAdult: '' };
            }
            if (this.evaluateStep(appId, data).effectivePassed) {
                return { unlocked: true, reason: 'passed', manualUnlocked, group, prereqGroup, missingPrereqSteps: [], lockMessageKid: '', lockMessageAdult: '' };
            }

            const missingPrereqSteps = prereqGroup.steps.filter(id => !this.evaluateStep(id, data).effectivePassed);
            if (missingPrereqSteps.length === 0) {
                return { unlocked: true, reason: 'group_cleared', manualUnlocked, group, prereqGroup, missingPrereqSteps: [], lockMessageKid: '', lockMessageAdult: '' };
            }

            const prereqFloors = prereqGroup.steps.map(id => `${STEPS[id].number}だんめ`).join('・');
            return {
                unlocked: false,
                reason: 'locked',
                manualUnlocked,
                group,
                prereqGroup,
                missingPrereqSteps,
                lockMessageKid: `${prereqFloors}を クリアすると ひらくよ！`,
                lockMessageAdult: `${prereqGroup.shortTitle} をすべて合格すると自動開放されます`
            };
        },

        isStepUnlocked(appId, dataArg) {
            return this.getStepUnlockInfo(appId, dataArg).unlocked;
        },

        setStepMemo(appId, memo) {
            const isExtra = Boolean(EX_STEPS[appId]);
            if (!STEPS[appId] && !isExtra) return '';
            const data = this.load();
            const bucket = isExtra ? data.extras : data.steps;
            bucket[appId].memo = typeof memo === 'string' ? memo.slice(0, 200) : '';
            this.save(data, { action: 'memo', appId });
            return bucket[appId].memo;
        },

        getStepWeakItems(appId, dataArg) {
            const data = dataArg || this.load();
            const weak = new Set();
            data.sessions.forEach(s => {
                if (s.stepId !== appId || !s.itemMistakes) return;
                Object.entries(s.itemMistakes).forEach(([k, count]) => {
                    if ((Number(count) || 0) > 0) {
                        weak.add(extractBaseMistakeKey(k));
                    }
                });
            });
            return weak;
        },

        // ---- パーフェクト判定（全範囲を1回でノーミス達成）----
        isFullPerfectSession(appId, s) {
            if (!s) return false;
            if (appId === 'abc_b' || appId === 'abc_read' || appId === 'abc_s' || appId === 'abc_upper') {
                return s.totalQuestions >= 26 && s.accuracy === 100 && s.missCount === 0;
            }
            if (appId === 'roman0') {
                return Boolean(
                    s.settings &&
                    Array.isArray(s.settings.selectedRows) &&
                    s.settings.selectedRows.length >= 10 &&
                    s.totalQuestions >= 20 &&
                    s.missCount === 0 &&
                    s.accuracy === 100
                );
            }
            if (appId === URA_STEP_ID) {
                return Boolean(
                    s.settings &&
                    Array.isArray(s.settings.selectedRows) &&
                    s.settings.selectedRows.length >= URA_ROW_ORDER.length &&
                    s.totalQuestions >= 20 &&
                    s.missCount === 0 &&
                    s.accuracy === 100
                );
            }
            if (appId === URA_MASTER_STEP_ID) {
                const is8Groups = Boolean(
                    s.settings &&
                    Array.isArray(s.settings.selectedRows) &&
                    s.settings.selectedRows.length >= URA_ROW_ORDER.length
                );
                const is60Sec = Boolean(
                    (s.settings && s.settings.mode === 'time' && Number(s.settings.time) >= 60) ||
                    Number(s.durationSec) >= 60
                );
                return Boolean(
                    is8Groups &&
                    is60Sec &&
                    s.clearCount > 0 &&
                    s.missCount === 0 &&
                    s.thruCount === 0
                );
            }
            if (appId === 'roman_puzzle' || appId === URA_PUZZLE_STEP_ID) {
                return Boolean(
                    s.settings &&
                    s.settings.genre === 'all' &&
                    s.clearCount >= 5 &&
                    s.missCount === 0
                );
            }
            if (appId === 'roman1') {
                return Boolean(
                    s.clearCount >= 10 &&
                    s.missCount === 0 &&
                    s.thruCount === 0 &&
                    s.vowelStats &&
                    VOWELS.every(v => ((s.vowelStats[v] && s.vowelStats[v].total) || 0) > 0)
                );
            }
            if (appId === 'roman2') {
                const is10Rows = Boolean(
                    s.settings &&
                    Array.isArray(s.settings.selectedRows) &&
                    s.settings.selectedRows.length >= 10
                );
                const is60Sec = Boolean(
                    (s.settings && s.settings.mode === 'time' && Number(s.settings.time) >= 60) ||
                    Number(s.durationSec) >= 60
                );
                return Boolean(
                    is10Rows &&
                    is60Sec &&
                    s.clearCount > 0 &&
                    s.missCount === 0 &&
                    s.thruCount === 0
                );
            }
            return false;
        },

        // ---- EXステップ評価ロジック（純粋関数）----
        evaluateExtraStep(appId, dataArg) {
            const step = EX_STEPS[appId];
            if (!step) return null;
            const data = dataArg || this.load();
            const sessions = data.sessions.filter(s => s.stepId === appId);
            const stepMeta = (data.extras && data.extras[appId]) || createDefaultStepMeta();
            const advancementMode = data.settings.advancementMode || 'auto';
            const today = nowIso();

            const playCount = Math.max(sessions.length, stepMeta.playCount || 0);
            const todayCount = sessions.filter(s => isSameLocalDay(s.timestamp, today)).length;
            const latestSession = sessions.length > 0 ? sessions[sessions.length - 1] : null;
            const lastPlayedAt = latestSession ? latestSession.timestamp : stepMeta.lastPlayedAt;

            let bestAccuracy = 0;
            let bestScore = null;
            sessions.forEach(s => {
                if ((Number(s.accuracy) || 0) > bestAccuracy) bestAccuracy = Number(s.accuracy) || 0;
                if (s.score != null && (bestScore === null || s.score > bestScore)) {
                    bestScore = s.score;
                }
            });

            const isUraPuzzle = appId === URA_PUZZLE_STEP_ID;
            const rowMap = isUraPuzzle ? null : computeRowMapFromSessions(sessions, URA_ROW_ORDER, URA_ROW_LABELS);
            const clearedGroupsCount = isUraPuzzle ? 0 : URA_ROW_ORDER.filter(rk => rowMap[rk].cleared).length;

            let autoStars = 0;
            if (sessions.length >= 1) {
                autoStars = 1;
                if (isUraPuzzle) {
                    if (sessions.some(s => s.clearCount >= 3 && s.accuracy >= 75)) {
                        autoStars = 2;
                    }
                    const perfectGenres = new Set();
                    sessions.forEach(s => {
                        if (s.clearCount >= 3 && s.missCount === 0 && s.settings && s.settings.genre) {
                            perfectGenres.add(s.settings.genre);
                        }
                    });
                    const pass3 =
                        sessions.some(s =>
                            s.clearCount >= 4 && s.missCount === 0 && s.settings &&
                            (s.settings.genre === 'all' || s.settings.spellHint === false || (Number(s.settings.shortestCount) || 0) >= 3)
                        ) ||
                        perfectGenres.size >= 2;
                    if (pass3) autoStars = 3;
                } else if (appId === URA_MASTER_STEP_ID) {
                    const is8GroupSession = (s) => Boolean(
                        s.settings &&
                        Array.isArray(s.settings.selectedRows) &&
                        s.settings.selectedRows.length >= URA_ROW_ORDER.length &&
                        s.clearCount > 0
                    );
                    if (sessions.some(s => is8GroupSession(s) && s.accuracy >= 80)) {
                        autoStars = 2;
                    }
                    if (sessions.some(s => is8GroupSession(s) && s.accuracy >= 100 && s.missCount === 0 && s.thruCount === 0)) {
                        autoStars = 3;
                    }
                } else {
                    if (clearedGroupsCount >= 3 || sessions.some(s =>
                        s.totalQuestions >= 20 && s.accuracy >= 80 && countDistinctRowsInSession(s) >= 4
                    )) {
                        autoStars = 2;
                    }
                    if (clearedGroupsCount >= URA_ROW_ORDER.length || sessions.some(s =>
                        s.totalQuestions >= 20 && s.accuracy >= 95 && countDistinctRowsInSession(s) >= 4
                    ) || (clearedGroupsCount >= 3 && sessions.some(s =>
                        s.totalQuestions >= 10 && s.settings && s.settings.hint === false && s.accuracy >= 90
                    ))) {
                        autoStars = 3;
                    }
                }
            } else if (stepMeta.played || playCount > 0) {
                autoStars = 1;
            }

            const fullPerfect = sessions.length > 0
                ? sessions.some(s => this.isFullPerfectSession(appId, s))
                : Boolean(stepMeta.perfect);
            if (fullPerfect) autoStars = 3;
            const noMissCount = sessions.filter(s => s.clearCount > 0 && s.missCount === 0 && s.thruCount === 0).length;

            const autoPassed = autoStars >= 2;
            const manualPassed = Boolean(stepMeta.manualPassed);
            const effectivePassed = advancementMode === 'manual' ? manualPassed : autoPassed;
            const master = Boolean(effectivePassed && autoStars === 3);

            let status = 'not_started';
            if (fullPerfect && effectivePassed) status = 'perfect';
            else if (master) status = 'master';
            else if (effectivePassed) status = 'passed';
            else if (stepMeta.played || playCount > 0) status = 'in_progress';

            const unlockInfo = this.getExtraUnlockInfo(appId, data);
            return {
                step,
                stepId: appId,
                isExtra: true,
                playCount,
                todayCount,
                lastPlayedAt,
                latestSession,
                bestAccuracy,
                bestScore,
                autoStars,
                autoPassed,
                manualPassed,
                manualPassedAt: stepMeta.manualPassedAt,
                manualUnlocked: Boolean(stepMeta.manualUnlocked),
                manualUnlockedAt: stepMeta.manualUnlockedAt,
                memo: stepMeta.memo || '',
                allChars: Boolean(stepMeta.allChars),
                remainingLettersCount: null,
                master,
                perfect: fullPerfect,
                noMissCount,
                advancementMode,
                effectivePassed,
                status,
                rowMap,
                clearedRowsCount: clearedGroupsCount,
                clearedGroupsCount,
                unlockInfo
            };
        },

        // ---- 評価ロジック（純粋関数）----
        evaluateStep(appId, dataArg) {
            if (EX_STEPS[appId]) return this.evaluateExtraStep(appId, dataArg);
            const step = STEPS[appId];
            if (!step) return null;
            const data = dataArg || this.load();
            const sessions = data.sessions.filter(s => s.stepId === appId);
            const stepMeta = data.steps[appId] || createDefaultStepMeta();
            const advancementMode = data.settings.advancementMode || 'auto';
            const today = nowIso();

            const playCount = Math.max(sessions.length, stepMeta.playCount || 0);
            const todayCount = sessions.filter(s => isSameLocalDay(s.timestamp, today)).length;
            const latestSession = sessions.length > 0 ? sessions[sessions.length - 1] : null;
            const lastPlayedAt = latestSession ? latestSession.timestamp : stepMeta.lastPlayedAt;

            let bestAccuracy = 0;
            let bestScore = null;
            sessions.forEach(s => {
                if ((Number(s.accuracy) || 0) > bestAccuracy) bestAccuracy = Number(s.accuracy) || 0;
                if (s.score != null && (bestScore === null || s.score > bestScore)) {
                    bestScore = s.score;
                }
            });

            let autoStars = 0;
            let rowMap = null;
            let clearedRowsCount = 0;
            let remainingLettersCount = null;

            const isAlphaStep = (appId === 'abc_b' || appId === 'abc_read' || appId === 'abc_s' || appId === 'abc_upper');
            if (isAlphaStep) {
                const stepMastery = this.getStepAlphabetMastery(appId, data);
                remainingLettersCount = stepMastery.remainingCount;
                if (sessions.length >= 1) {
                    autoStars = 1;
                    const all26Cleared = Boolean(stepMastery.allCleared || stepMeta.allChars);
                    if (all26Cleared) autoStars = 2;
                    const pass3 = all26Cleared &&
                        stepMastery.missed.length === 0 &&
                        sessions.some(s => s.totalQuestions >= 10 && s.accuracy >= 90);
                    if (pass3) autoStars = 3;
                } else {
                    if (stepMeta.legacyCleared) {
                        autoStars = stepMeta.perfect ? 3 : 2;
                    } else if (stepMeta.played || playCount > 0) {
                        autoStars = 1;
                    }
                }
            } else if (sessions.length >= 1) {
                autoStars = 1;

                if (appId === 'roman0') {
                    rowMap = computeRowMapFromSessions(sessions);
                    clearedRowsCount = ROW_ORDER.filter(rk => rowMap[rk].cleared).length;
                    if (clearedRowsCount >= 3 || sessions.some(s =>
                        s.totalQuestions >= 20 && s.accuracy >= 80 && countDistinctRowsInSession(s) >= 5
                    )) {
                        autoStars = 2;
                    }
                    if (clearedRowsCount >= 10 || sessions.some(s =>
                        s.totalQuestions >= 20 && s.accuracy >= 95 && countDistinctRowsInSession(s) >= 5
                    ) || (clearedRowsCount >= 3 && sessions.some(s =>
                        s.totalQuestions >= 10 && s.settings && s.settings.hint === false && s.accuracy >= 90
                    ))) {
                        autoStars = 3;
                    }
                } else if (appId === 'roman_puzzle') {
                    if (sessions.some(s => s.clearCount >= 3 && s.accuracy >= 75)) {
                        autoStars = 2;
                    }
                    const perfectGenres = new Set();
                    sessions.forEach(s => {
                        if (s.clearCount >= 3 && s.missCount === 0 && s.settings && s.settings.genre) {
                            perfectGenres.add(s.settings.genre);
                        }
                    });
                    const pass3 =
                        sessions.some(s =>
                            s.clearCount >= 4 && s.missCount === 0 && s.settings &&
                            (s.settings.genre === 'all' || s.settings.spellHint === false || (Number(s.settings.shortestCount) || 0) >= 3)
                        ) ||
                        perfectGenres.size >= 2;
                    if (pass3) autoStars = 3;
                } else if (appId === 'roman1') {
                    const hasAll5Vowels = (s) => Boolean(
                        s.vowelStats && VOWELS.every(v => ((s.vowelStats[v] && s.vowelStats[v].total) || 0) > 0)
                    );
                    if (sessions.some(s =>
                        hasAll5Vowels(s) && (
                            (s.clearCount >= 10 && s.accuracy >= 80) ||
                            (s.settings && s.settings.mode === 'nomiss' && s.clearCount >= 8)
                        )
                    )) {
                        autoStars = 2;
                    }
                    if (sessions.some(s =>
                        (s.settings && s.settings.speed !== 'slow' && s.clearCount >= 15 && s.accuracy >= 90) ||
                        (s.settings && s.settings.mode === 'nomiss' && s.clearCount >= 12)
                    )) {
                        autoStars = 3;
                    }
                } else if (appId === 'roman2') {
                    rowMap = computeRowMapFromSessions(sessions);
                    clearedRowsCount = ROW_ORDER.filter(rk => rowMap[rk].cleared).length;
                    const is10RowSession = (s) => Boolean(
                        s.settings &&
                        Array.isArray(s.settings.selectedRows) &&
                        s.settings.selectedRows.length >= 10 &&
                        s.clearCount > 0
                    );
                    if (sessions.some(s => is10RowSession(s) && s.accuracy >= 80)) {
                        autoStars = 2;
                    }
                    if (sessions.some(s => is10RowSession(s) && s.accuracy >= 100 && s.missCount === 0 && s.thruCount === 0)) {
                        autoStars = 3;
                    }
                }
            } else {
                if (appId === 'roman0' || appId === 'roman2') {
                    rowMap = computeRowMapFromSessions([]);
                }
                if (stepMeta.legacyCleared) {
                    autoStars = stepMeta.perfect ? 3 : 2;
                } else if (stepMeta.played || playCount > 0) {
                    autoStars = 1;
                }
            }

            const fullPerfect = sessions.length > 0
                ? sessions.some(s => this.isFullPerfectSession(appId, s))
                : Boolean(stepMeta.legacyCleared && stepMeta.perfect);
            if (fullPerfect) {
                autoStars = 3;
            }
            const noMissCount = sessions.filter(s => s.clearCount > 0 && s.missCount === 0 && s.thruCount === 0).length;

            const autoPassed = autoStars >= 2;
            const manualPassed = Boolean(stepMeta.manualPassed);
            const effectivePassed = advancementMode === 'manual' ? manualPassed : autoPassed;
            const master = Boolean(effectivePassed && autoStars === 3);

            let status = 'not_started';
            if (fullPerfect && effectivePassed) {
                status = 'perfect';
            } else if (master) {
                status = 'master';
            } else if (effectivePassed) {
                status = 'passed';
            } else if (stepMeta.played || playCount > 0) {
                status = 'in_progress';
            }

            return {
                step,
                stepId: appId,
                playCount,
                todayCount,
                lastPlayedAt,
                latestSession,
                bestAccuracy,
                bestScore,
                autoStars,
                autoPassed,
                manualPassed,
                manualPassedAt: stepMeta.manualPassedAt,
                manualUnlocked: Boolean(stepMeta.manualUnlocked),
                manualUnlockedAt: stepMeta.manualUnlockedAt,
                memo: stepMeta.memo || '',
                allChars: Boolean(stepMeta.allChars),
                remainingLettersCount,
                master,
                perfect: fullPerfect,
                noMissCount,
                advancementMode,
                effectivePassed,
                status,
                rowMap,
                clearedRowsCount
            };
        },

        // ---- 既存 common.js / index.html 互換API ----
        getRecord(appId) {
            const isExtra = Boolean(EX_STEPS[appId]);
            if (!appId || (!STEPS[appId] && !isExtra)) {
                return {
                    played: false,
                    cleared: false,
                    autoPassed: false,
                    manualPassed: false,
                    manualUnlocked: false,
                    unlocked: false,
                    unlockReason: 'locked',
                    lockMessageKid: '',
                    remainingLettersCount: null,
                    autoStars: 0,
                    allChars: false,
                    master: false,
                    perfect: false,
                    noMissCount: 0,
                    playCount: 0,
                    clearCount: 0,
                    lastPlayedAt: null,
                    bestAccuracy: 0,
                    bestScore: null,
                    memo: ''
                };
            }
            const data = this.load();
            const meta = (isExtra ? data.extras[appId] : data.steps[appId]) || createDefaultStepMeta();
            const ev = isExtra ? this.evaluateExtraStep(appId, data) : this.evaluateStep(appId, data);
            const unlockInfo = isExtra ? this.getExtraUnlockInfo(appId, data) : this.getStepUnlockInfo(appId, data);
            return {
                played: Boolean(meta.played || ev.playCount > 0),
                cleared: ev.effectivePassed,
                autoPassed: ev.autoPassed,
                manualPassed: ev.manualPassed,
                manualUnlocked: unlockInfo.manualUnlocked,
                unlocked: unlockInfo.unlocked,
                unlockReason: unlockInfo.reason,
                lockMessageKid: unlockInfo.lockMessageKid || '',
                remainingLettersCount: ev.remainingLettersCount,
                autoStars: ev.autoStars,
                allChars: Boolean(meta.allChars),
                master: ev.master,
                perfect: ev.perfect,
                noMissCount: ev.noMissCount,
                playCount: ev.playCount,
                clearCount: Math.max(meta.clearCount || 0, ev.effectivePassed ? 1 : 0),
                lastPlayedAt: ev.lastPlayedAt,
                bestAccuracy: ev.bestAccuracy,
                bestScore: ev.bestScore,
                memo: meta.memo || ''
            };
        },

        markPlayed(appId) {
            const isExtra = Boolean(EX_STEPS[appId]);
            if (!appId || (!STEPS[appId] && !isExtra)) return;
            const data = this.load();
            const meta = isExtra ? data.extras[appId] : data.steps[appId];
            meta.played = true;
            meta.playCount = (meta.playCount || 0) + 1;
            meta.lastPlayedAt = nowIso();
            this.save(data, { action: 'markPlayed', appId });
        },

        markCleared(appId, metaArg = {}) {
            if (!appId || !STEPS[appId]) {
                return { isFirstClear: false, isAllJustCleared: false, clearedCount: this.getClearedCount() };
            }
            const data = this.load();
            const prevClearedCount = STEP_ORDER.filter(id => this.evaluateStep(id, data).effectivePassed).length;
            const wasAllCleared = prevClearedCount === STEP_ORDER.length;
            const prevEval = this.evaluateStep(appId, data);
            const meta = data.steps[appId];

            const latestForStep = data.sessions.filter(s => s.stepId === appId).slice(-1)[0];
            const hasRecentSession = latestForStep && (Date.now() - new Date(latestForStep.timestamp).getTime()) < 5000;

            meta.played = true;
            meta.allChars = Boolean(meta.allChars || metaArg.allChars);
            meta.perfect = Boolean(meta.perfect || metaArg.perfect);
            meta.playCount = Math.max(meta.playCount || 0, 1);
            if (!hasRecentSession) {
                meta.legacyCleared = true;
                meta.clearCount = (meta.clearCount || 0) + 1;
            }
            meta.lastPlayedAt = nowIso();

            const saved = this.save(data, { action: 'markCleared', appId });
            const nextEval = this.evaluateStep(appId, saved);
            const clearedCount = STEP_ORDER.filter(id => this.evaluateStep(id, saved).effectivePassed).length;
            return {
                isFirstClear: !prevEval.effectivePassed && nextEval.effectivePassed,
                isAllJustCleared: !wasAllCleared && clearedCount === STEP_ORDER.length,
                clearedCount
            };
        },

        recordSession(appId, payload = {}) {
            const isExtra = Boolean(EX_STEPS[appId]);
            const step = STEPS[appId] || EX_STEPS[appId];
            if (!step) {
                console.warn('ProgressManager.recordSession: unknown appId', appId);
                return null;
            }

            const data = this.load();
            const wasUraUnlocked = this.isUraUnlocked(data);
            const wasUraPuzzleUnlocked = this.isUraPuzzleUnlocked(data);
            const wasUraMasterUnlocked = this.isUraMasterUnlocked(data);
            const prevClearedCount = STEP_ORDER.filter(id => this.evaluateStep(id, data).effectivePassed).length;
            const wasAllCleared = prevClearedCount === STEP_ORDER.length;
            const prevEval = isExtra ? this.evaluateExtraStep(appId, data) : this.evaluateStep(appId, data);
            const prevWeakItems = this.getStepWeakItems(appId, data);

            const normalizedMistakes = {};
            if (payload.itemMistakes && typeof payload.itemMistakes === 'object') {
                Object.entries(payload.itemMistakes).forEach(([k, v]) => {
                    const num = Number(v) || 0;
                    if (num > 0) normalizedMistakes[k] = num;
                });
            }

            const session = {
                id: 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                stepId: appId,
                timestamp: nowIso(),
                totalQuestions: Math.max(0, Number(payload.totalQuestions) || 0),
                clearCount: Math.max(0, Number(payload.clearCount ?? payload.firstTryCorrect) || 0),
                firstTryCorrect: Math.max(0, Number(payload.firstTryCorrect ?? payload.clearCount) || 0),
                accuracy: Math.max(0, Math.min(100, Math.round(Number(payload.accuracy) || 0))),
                score: payload.score != null ? Math.round(Number(payload.score)) : null,
                maxCombo: payload.maxCombo != null ? Number(payload.maxCombo) : null,
                missCount: Math.max(0, Number(payload.missCount) || 0),
                thruCount: Math.max(0, Number(payload.thruCount) || 0),
                durationSec: Math.max(1, Math.round(Number(payload.durationSec) || 1)),
                settings: payload.settings && typeof payload.settings === 'object' ? payload.settings : {},
                itemsTested: Array.isArray(payload.itemsTested) ? payload.itemsTested : [],
                itemMistakes: normalizedMistakes,
                rowStats: payload.rowStats && typeof payload.rowStats === 'object' ? payload.rowStats : null,
                vowelStats: payload.vowelStats && typeof payload.vowelStats === 'object' ? payload.vowelStats : null
            };

            data.sessions.push(session);
            if (data.sessions.length > MAX_SESSIONS) {
                data.sessions = data.sessions.slice(-MAX_SESSIONS);
            }

            const meta = isExtra ? data.extras[appId] : data.steps[appId];
            meta.played = true;
            meta.playCount = Math.max((meta.playCount || 0), data.sessions.filter(s => s.stepId === appId).length);
            meta.clearCount = (meta.clearCount || 0) + 1;
            let cumulativeAllCleared = false;
            if (['abc_b', 'abc_read', 'abc_s', 'abc_upper'].includes(appId)) {
                cumulativeAllCleared = this.getStepAlphabetMastery(appId, data).allCleared;
            }
            const isSessionNoMiss = session.clearCount > 0 && session.missCount === 0 && session.thruCount === 0;
            const isFullPerfect = this.isFullPerfectSession(appId, session);
            meta.allChars = Boolean(meta.allChars || payload.allChars || cumulativeAllCleared);
            meta.perfect = Boolean(meta.perfect || isFullPerfect);
            meta.lastPlayedAt = session.timestamp;

            const savedData = this.save(data, { action: 'recordSession', appId, session });
            const nextEval = isExtra ? this.evaluateExtraStep(appId, savedData) : this.evaluateStep(appId, savedData);
            const clearedCount = STEP_ORDER.filter(id => this.evaluateStep(id, savedData).effectivePassed).length;
            const isNowUraUnlocked = this.isUraUnlocked(savedData);
            const isNowUraPuzzleUnlocked = this.isUraPuzzleUnlocked(savedData);
            const isNowUraMasterUnlocked = this.isUraMasterUnlocked(savedData);
            const justUnlockedUra = !isExtra && !wasUraUnlocked && isNowUraUnlocked;
            const justUnlockedUraPuzzle = !wasUraPuzzleUnlocked && isNowUraPuzzleUnlocked;
            const justUnlockedUraMaster = !isExtra && !wasUraMasterUnlocked && isNowUraMasterUnlocked;

            // 苦手リベンジ（克服した文字）
            const mistakeBaseKeys = new Set(Object.keys(normalizedMistakes).map(extractBaseMistakeKey));
            const overcomeSet = new Set();
            session.itemsTested.forEach(item => {
                const base = extractBaseMistakeKey(item);
                if (prevWeakItems.has(base) && !mistakeBaseKeys.has(base)) {
                    overcomeSet.add(base);
                }
            });
            const overcomeItems = Array.from(overcomeSet).slice(0, 6);

            const todayTotalPlays = savedData.sessions.filter(s => isSameLocalDay(s.timestamp, session.timestamp)).length;
            const nextStepId = (!isExtra && step.number < STEP_ORDER.length) ? STEP_ORDER[step.number] : null;
            const nextStep = nextStepId ? STEPS[nextStepId] : null;

            const progressInfo = {
                isFirstClear: !prevEval.effectivePassed && nextEval.effectivePassed,
                isAllJustCleared: !isExtra && !wasAllCleared && clearedCount === STEP_ORDER.length,
                justUnlockedUra,
                justUnlockedUraPuzzle,
                justUnlockedUraMaster,
                clearedCount
            };

            return {
                step,
                session,
                prevEval,
                nextEval,
                isNewBestAccuracy: prevEval.playCount > 0 && session.accuracy > prevEval.bestAccuracy,
                isNewBestScore: session.score != null && prevEval.bestScore != null && session.score > prevEval.bestScore,
                accuracyDiff: prevEval.latestSession ? (session.accuracy - prevEval.latestSession.accuracy) : null,
                justPassed: progressInfo.isFirstClear,
                justMastered: !prevEval.master && nextEval.master,
                justFullPerfect: !prevEval.perfect && nextEval.perfect,
                justUnlockedUra,
                justUnlockedUraPuzzle,
                justUnlockedUraMaster,
                isSessionNoMiss,
                isFullPerfect,
                overcomeItems,
                nextStep,
                todayTotalPlays,
                allTotalPlays: savedData.sessions.length,
                progressInfo
            };
        },

        hasAnyRecord() {
            const data = this.load();
            return data.sessions.length > 0 ||
                STEP_ORDER.some(id => {
                    const m = data.steps[id];
                    return m && (m.played || m.legacyCleared || m.manualPassed || m.playCount > 0);
                }) ||
                EX_STEP_ORDER.some(id => {
                    const m = data.extras && data.extras[id];
                    return m && (m.played || m.legacyCleared || m.manualPassed || m.playCount > 0);
                });
        },

        getStatsSummary() {
            const data = this.load();
            let playedCount = 0;
            let clearedCount = 0;
            let allCharsCount = 0;
            let masterCount = 0;
            let perfectCount = 0;
            STEP_ORDER.forEach(id => {
                const m = data.steps[id] || createDefaultStepMeta();
                const ev = this.evaluateStep(id, data);
                if (m.played || ev.playCount > 0) playedCount++;
                if (ev.effectivePassed) clearedCount++;
                if (m.allChars) allCharsCount++;
                if (ev.master) masterCount++;
                if (ev.perfect) perfectCount++;
            });
            return {
                playedCount,
                clearedCount,
                allCharsCount,
                masterCount,
                perfectCount,
                total: STEP_ORDER.length
            };
        },

        isCleared(appId) {
            const ev = this.evaluateStep(appId);
            return Boolean(ev && ev.effectivePassed);
        },

        getClearedCount() {
            const data = this.load();
            return STEP_ORDER.filter(id => this.evaluateStep(id, data).effectivePassed).length;
        },

        getNextStep(dataArg) {
            const data = dataArg || this.load();
            const foundId = STEP_ORDER.find(id => !this.evaluateStep(id, data).effectivePassed);
            if (!foundId) return null;
            return ACTIVE_CURRICULUM.find(c => c.id === foundId) || STEPS[foundId];
        },

        getNextOf(appId) {
            const idx = ACTIVE_CURRICULUM.findIndex(item => item.id === appId);
            if (idx === -1 || idx >= ACTIVE_CURRICULUM.length - 1) return null;
            return ACTIVE_CURRICULUM[idx + 1];
        },

        snapshot() {
            return JSON.parse(JSON.stringify(this.load()));
        },

        restore(snap) {
            if (!snap || typeof snap !== 'object') return;
            if (snap.schemaVersion === SCHEMA_VERSION && Array.isArray(snap.sessions)) {
                this.save(snap, { action: 'restore' });
            } else {
                const migrated = createEmptyData(this._userId);
                STEP_ORDER.forEach(id => {
                    const s = snap[id];
                    if (s && typeof s === 'object') {
                        migrated.steps[id].played = Boolean(s.played);
                        migrated.steps[id].legacyCleared = Boolean(s.cleared);
                        migrated.steps[id].allChars = Boolean(s.allChars);
                        migrated.steps[id].perfect = Boolean(s.perfect);
                    }
                });
                this.save(migrated, { action: 'restore' });
            }
        },

        resetAll() {
            this._adapter.clear(this.getStorageKey());
            if (this._userId === 'local-default' && !this._storageKey) {
                this._adapter.clear(LEGACY_STORAGE_KEY);
                this._adapter.clear(BACKUP_KEY);
            }
            this._emitChange({ action: 'reset' });
        },

        // ---- ステップ別アルファベット習熟度・出題ピックアップ（1F〜4F） ----
        getStepAlphabetMastery(appId, dataArg) {
            const data = dataArg || this.load();
            const sessions = data.sessions.filter(s => s.stepId === appId);
            const letters = {};
            ALPHABET.forEach(ch => {
                letters[ch] = {
                    char: ch,
                    lastOutcome: 'none', // 'none' | 'cleared' | 'missed'
                    everMissed: false,
                    totalTested: 0,
                    totalMistakes: 0
                };
            });

            sessions.forEach(s => {
                const testedSet = new Set();
                (s.itemsTested || []).forEach(ch => {
                    const up = String(ch).toUpperCase();
                    if (letters[up]) testedSet.add(up);
                });
                const mistakeMap = {};
                Object.entries(s.itemMistakes || {}).forEach(([k, v]) => {
                    const up = extractBaseMistakeKey(k).toUpperCase();
                    const num = Number(v) || 0;
                    if (letters[up] && num > 0) {
                        mistakeMap[up] = (mistakeMap[up] || 0) + num;
                        testedSet.add(up);
                    }
                });
                testedSet.forEach(up => {
                    const info = letters[up];
                    info.totalTested += 1;
                    if (mistakeMap[up] > 0) {
                        info.lastOutcome = 'missed';
                        info.everMissed = true;
                        info.totalMistakes += mistakeMap[up];
                    } else {
                        info.lastOutcome = 'cleared';
                    }
                });
            });

            const missed = [];
            const untested = [];
            const overcome = [];
            const mastered = [];
            ALPHABET.forEach(ch => {
                const info = letters[ch];
                if (info.lastOutcome === 'missed') missed.push(ch);
                else if (info.lastOutcome === 'none') untested.push(ch);
                else if (info.everMissed) overcome.push(ch);
                else mastered.push(ch);
            });

            const cleared = overcome.concat(mastered);
            return {
                appId,
                letters,
                missed,
                untested,
                overcome,
                mastered,
                cleared,
                clearedCount: cleared.length,
                remainingCount: ALPHABET.length - cleared.length,
                allCleared: cleared.length === ALPHABET.length
            };
        },

        pickAlphabetQuestions(appId, count, mode = 'weak_first', dataArg) {
            const shuffle = (arr) => {
                const copy = arr.slice();
                for (let i = copy.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    const tmp = copy[i];
                    copy[i] = copy[j];
                    copy[j] = tmp;
                }
                return copy;
            };

            const targetCount = Math.max(1, Math.min(ALPHABET.length, Number(count) || ALPHABET.length));
            if (mode !== 'weak_first' || targetCount >= ALPHABET.length) {
                return shuffle(ALPHABET).slice(0, targetCount);
            }

            // 案B：にがて(missed) → まだ(untested) を優先し、足りない分は 克服済み(overcome) → 安定(mastered) で補う
            const m = this.getStepAlphabetMastery(appId, dataArg);
            const ordered = [
                ...shuffle(m.missed),
                ...shuffle(m.untested),
                ...shuffle(m.overcome),
                ...shuffle(m.mastered)
            ];
            const picked = [];
            const seen = new Set();
            for (let i = 0; i < ordered.length && picked.length < targetCount; i++) {
                const ch = ordered[i];
                if (!seen.has(ch)) {
                    seen.add(ch);
                    picked.push(ch);
                }
            }
            return shuffle(picked);
        },

        // ---- ローマじ つなぎ（5F 表 / EX 裏）行別進捗・連続出題プランナー ----
        getRoman0RowMastery(appId = 'roman0', dataArg) {
            const isUra = appId === URA_STEP_ID;
            const order = isUra ? URA_ROW_ORDER.slice() : ROW_ORDER.slice();
            const labels = isUra ? URA_ROW_LABELS : ROW_LABELS;
            const data = dataArg || this.load();
            const sessions = data.sessions.filter(s => s.stepId === appId);
            const rowMap = computeRowMapFromSessions(sessions, order, labels);

            const weakKanaSet = new Set();
            const everMissedKanaSet = new Set();
            sessions.forEach(s => {
                Object.entries(s.itemMistakes || {}).forEach(([k, v]) => {
                    if ((Number(v) || 0) > 0) {
                        const base = extractBaseMistakeKey(k);
                        if (base) everMissedKanaSet.add(base);
                    }
                });
            });
            sessions.slice(-3).forEach(s => {
                Object.entries(s.itemMistakes || {}).forEach(([k, v]) => {
                    if ((Number(v) || 0) > 0) {
                        const base = extractBaseMistakeKey(k);
                        if (base) weakKanaSet.add(base);
                    }
                });
            });

            const clearedRows = order.filter(rk => rowMap[rk].cleared);
            const unclearedRows = order.filter(rk => !rowMap[rk].cleared);
            return {
                appId,
                order,
                labels,
                rowMap,
                clearedRows,
                unclearedRows,
                clearedCount: clearedRows.length,
                totalRows: order.length,
                allCleared: unclearedRows.length === 0,
                weakKana: Array.from(weakKanaSet),
                everMissedKana: Array.from(everMissedKanaSet)
            };
        },

        planRoman0Questions(appId, allItems, options = {}, dataArg) {
            const shuffle = (arr) => {
                const copy = arr.slice();
                for (let i = copy.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    const tmp = copy[i];
                    copy[i] = copy[j];
                    copy[j] = tmp;
                }
                return copy;
            };

            const mode = options.mode === 'step' || options.mode === 'random' ? options.mode : 'progress';
            const selectedRows = Array.isArray(options.selectedRows) && options.selectedRows.length > 0
                ? options.selectedRows
                : (appId === URA_STEP_ID ? URA_ROW_ORDER.slice() : ROW_ORDER.slice());
            const items = Array.isArray(allItems) ? allItems : [];
            const filteredBase = items.filter(q => selectedRows.includes(q.row));
            const filtered = filteredBase.length > 0 ? filteredBase : items.slice();
            const mastery = this.getRoman0RowMastery(appId, dataArg);
            const activeOrder = mastery.order.filter(rk => selectedRows.includes(rk));
            const unclearedActiveRows = activeOrder.filter(rk => !mastery.rowMap[rk].cleared);
            const targetCount = options.count === 'all'
                ? filtered.length
                : Math.min(filtered.length, Math.max(1, parseInt(options.count, 10) || 10));

            let picked = [];
            let focusRows = [];

            if (mode === 'step') {
                picked = filtered.slice(0, targetCount);
                const seenRows = new Set(picked.map(q => q.row));
                focusRows = activeOrder.filter(rk => seenRows.has(rk));
            } else if (mode === 'random') {
                picked = shuffle(filtered).slice(0, targetCount);
                const seenRows = new Set(picked.map(q => q.row));
                focusRows = activeOrder.filter(rk => seenRows.has(rk));
            } else {
                const weakSet = new Set(mastery.weakKana);
                if (unclearedActiveRows.length > 0) {
                    const pickedKeys = new Set();
                    for (let i = 0; i < unclearedActiveRows.length && picked.length < targetCount; i++) {
                        const rk = unclearedActiveRows[i];
                        const rowItems = filtered.filter(q => q.row === rk);
                        for (let j = 0; j < rowItems.length && picked.length < targetCount; j++) {
                            const item = rowItems[j];
                            if (!pickedKeys.has(item.kana)) {
                                picked.push(item);
                                pickedKeys.add(item.kana);
                            }
                        }
                    }
                    const focusSet = new Set(picked.map(q => q.row));
                    focusRows = unclearedActiveRows.filter(rk => focusSet.has(rk));

                    // 未クリア行をすべて詰めても問数に満たない場合は、既習行からにがて優先→その他で補充
                    if (picked.length < targetCount) {
                        const remaining = filtered.filter(q => !pickedKeys.has(q.kana));
                        const weakRem = shuffle(remaining.filter(q => weakSet.has(q.kana)));
                        const otherRem = shuffle(remaining.filter(q => !weakSet.has(q.kana)));
                        const pad = weakRem.concat(otherRem);
                        for (let i = 0; i < pad.length && picked.length < targetCount; i++) {
                            picked.push(pad[i]);
                            pickedKeys.add(pad[i].kana);
                        }
                    }
                } else {
                    // 選択行がすべてクリア済みのときは、にがて優先＋シャッフルで復習セットを作成
                    const weakPool = shuffle(filtered.filter(q => weakSet.has(q.kana)));
                    const otherPool = shuffle(filtered.filter(q => !weakSet.has(q.kana)));
                    picked = weakPool.concat(otherPool).slice(0, targetCount);
                    focusRows = [];
                }
            }

            return {
                questions: picked,
                focusRows,
                unclearedActiveRows,
                allSelectedCleared: unclearedActiveRows.length === 0,
                mastery
            };
        },

        // ---- 分析ロジック（純粋関数）----
        getAlphabetAnalytics(dataArg, filterStepId = 'all') {
            const data = dataArg || this.load();
            const alphaIds = ['abc_b', 'abc_read', 'abc_s', 'abc_upper'];
            const targetIds = (filterStepId && filterStepId !== 'all' && alphaIds.includes(filterStepId))
                ? [filterStepId]
                : alphaIds;

            const relevantSessions = data.sessions.filter(s => targetIds.includes(s.stepId));
            const recentSessions = relevantSessions.slice(-RECENT_WINDOW);

            const letters = {};
            ALPHABET.forEach(ch => {
                letters[ch] = {
                    char: ch,
                    totalTested: 0,
                    totalMistakes: 0,
                    recentTested: 0,
                    recentMistakes: 0,
                    lastOutcome: 'none',
                    everMissed: false,
                    consecutiveNoMiss: 0,
                    status: 'untested',
                    kidStatus: 'untested'
                };
            });

            relevantSessions.forEach(s => {
                const testedSet = new Set();
                const mistakeMap = {};
                (s.itemsTested || []).forEach(ch => {
                    const up = String(ch).toUpperCase();
                    if (letters[up]) testedSet.add(up);
                });
                Object.entries(s.itemMistakes || {}).forEach(([k, count]) => {
                    const up = extractBaseMistakeKey(k).toUpperCase();
                    const c = Number(count) || 0;
                    if (letters[up] && c > 0) {
                        mistakeMap[up] = (mistakeMap[up] || 0) + c;
                        testedSet.add(up);
                    }
                });
                testedSet.forEach(up => {
                    const l = letters[up];
                    l.totalTested += 1;
                    if (mistakeMap[up] > 0) {
                        l.totalMistakes += mistakeMap[up];
                        l.lastOutcome = 'missed';
                        l.everMissed = true;
                        l.consecutiveNoMiss = 0;
                    } else {
                        l.lastOutcome = 'cleared';
                        l.consecutiveNoMiss += 1;
                    }
                });
            });

            recentSessions.forEach(s => {
                const seen = new Set();
                (s.itemsTested || []).forEach(ch => {
                    const up = String(ch).toUpperCase();
                    if (letters[up] && !seen.has(up)) {
                        letters[up].recentTested += 1;
                        seen.add(up);
                    }
                });
                Object.entries(s.itemMistakes || {}).forEach(([k, count]) => {
                    const up = extractBaseMistakeKey(k).toUpperCase();
                    if (letters[up]) {
                        letters[up].recentMistakes += Number(count) || 0;
                    }
                });
            });

            const weakList = [];
            const overcomeList = [];
            const kidOvercomeList = [];
            const masteredList = [];

            ALPHABET.forEach(ch => {
                const l = letters[ch];
                if (l.totalTested === 0 && l.totalMistakes === 0) {
                    l.status = 'untested';
                    l.kidStatus = 'untested';
                } else if (l.lastOutcome === 'missed') {
                    l.status = 'weak';
                    l.kidStatus = 'weak';
                    weakList.push(l);
                } else if (l.everMissed) {
                    // 学習補助者用には過去のつまずき履歴を保持（克服済み／定着を見取れるようにする）
                    // こども用には「過去のミスは傷にならない」よう、2回連続ノーミスで「できた」へ統合
                    l.status = 'overcome';
                    overcomeList.push(l);
                    if (l.consecutiveNoMiss === 1) {
                        l.kidStatus = 'overcome';
                        kidOvercomeList.push(l);
                    } else {
                        l.kidStatus = 'mastered';
                    }
                } else {
                    l.status = 'mastered';
                    l.kidStatus = 'mastered';
                    masteredList.push(l);
                }
            });

            weakList.sort((a, b) => b.recentMistakes - a.recentMistakes || b.totalMistakes - a.totalMistakes);
            overcomeList.sort((a, b) => b.totalMistakes - a.totalMistakes);
            kidOvercomeList.sort((a, b) => b.totalMistakes - a.totalMistakes);

            const confusionAlerts = CONFUSION_PAIRS
                .filter(([a, b]) => letters[a].status === 'weak' || letters[b].status === 'weak')
                .map(([a, b]) => ({
                    pair: `${a} / ${b}`,
                    letters: [a, b],
                    aStatus: letters[a].status,
                    bStatus: letters[b].status
                }));

            return {
                filterStepId,
                sessionCount: relevantSessions.length,
                letters,
                weakList,
                overcomeList,
                kidOvercomeList,
                masteredList,
                confusionAlerts
            };
        },

        getKanaAnalytics(variant = 'omote', dataArg) {
            const data = dataArg || this.load();
            const isUra = variant === 'ura';
            const stepId = isUra ? URA_STEP_ID : 'roman0';
            const list = isUra ? ALL_URA_KANA : ALL_50ON_KANA;
            const sessions = data.sessions.filter(s => s.stepId === stepId);

            const kanaMap = {};
            list.forEach(k => {
                kanaMap[k] = {
                    kana: k,
                    totalTested: 0,
                    totalMistakes: 0,
                    lastOutcome: 'none',
                    everMissed: false,
                    consecutiveNoMiss: 0,
                    status: 'untested',
                    kidStatus: 'untested'
                };
            });

            sessions.forEach(s => {
                const testedSet = new Set();
                const mistakeMap = {};
                (s.itemsTested || []).forEach(k => {
                    const base = extractBaseMistakeKey(String(k));
                    if (kanaMap[base]) testedSet.add(base);
                });
                Object.entries(s.itemMistakes || {}).forEach(([k, count]) => {
                    const base = extractBaseMistakeKey(String(k));
                    const c = Number(count) || 0;
                    if (kanaMap[base] && c > 0) {
                        mistakeMap[base] = (mistakeMap[base] || 0) + c;
                        testedSet.add(base);
                    }
                });
                testedSet.forEach(k => {
                    const info = kanaMap[k];
                    info.totalTested += 1;
                    if (mistakeMap[k] > 0) {
                        info.totalMistakes += mistakeMap[k];
                        info.lastOutcome = 'missed';
                        info.everMissed = true;
                        info.consecutiveNoMiss = 0;
                    } else {
                        info.lastOutcome = 'cleared';
                        info.consecutiveNoMiss += 1;
                    }
                });
            });

            let clearedCount = 0;
            let weakCount = 0;
            let overcomeCount = 0;
            list.forEach(k => {
                const info = kanaMap[k];
                if (info.totalTested === 0 && info.totalMistakes === 0) {
                    info.status = 'untested';
                    info.kidStatus = 'untested';
                } else if (info.lastOutcome === 'missed') {
                    info.status = 'weak';
                    info.kidStatus = 'weak';
                    weakCount += 1;
                } else if (info.everMissed) {
                    info.status = 'overcome';
                    clearedCount += 1;
                    if (info.consecutiveNoMiss === 1) {
                        info.kidStatus = 'overcome';
                        overcomeCount += 1;
                    } else {
                        info.kidStatus = 'mastered';
                    }
                } else {
                    info.status = 'mastered';
                    info.kidStatus = 'mastered';
                    clearedCount += 1;
                }
            });

            return {
                variant: isUra ? 'ura' : 'omote',
                sessionCount: sessions.length,
                kanaMap,
                totalCount: list.length,
                clearedCount,
                weakCount,
                overcomeCount,
                allCleared: clearedCount === list.length
            };
        },

        getRomajiAnalytics(dataArg) {
            const data = dataArg || this.load();
            const roman0Sessions = data.sessions.filter(s => s.stepId === 'roman0');
            const uraSessions = data.sessions.filter(s => s.stepId === URA_STEP_ID);
            const uraMasterSessions = data.sessions.filter(s => s.stepId === URA_MASTER_STEP_ID);
            const puzzleSessions = data.sessions.filter(s => s.stepId === 'roman_puzzle');
            const roman1Sessions = data.sessions.filter(s => s.stepId === 'roman1');
            const roman2Sessions = data.sessions.filter(s => s.stepId === 'roman2');
            const allRomajiSessions = data.sessions.filter(s =>
                ['roman0', 'roman_puzzle', 'roman1', 'roman2'].includes(s.stepId)
            );

            // 母音 (roman1 + roman2)
            const vowelTotals = {};
            VOWELS.forEach(v => {
                vowelTotals[v] = { key: v, total: 0, misses: 0, accuracy: null };
            });

            roman1Sessions.concat(roman2Sessions).forEach(s => {
                if (!s.vowelStats) return;
                VOWELS.forEach(v => {
                    const vs = s.vowelStats[v] || s.vowelStats[v.toLowerCase()];
                    if (!vs) return;
                    const total = Number(vs.total) || 0;
                    const misses = vs.misses !== undefined
                        ? (Number(vs.misses) || 0)
                        : Math.max(0, total - (Number(vs.success) || 0));
                    vowelTotals[v].total += total;
                    vowelTotals[v].misses += misses;
                });
            });

            VOWELS.forEach(v => {
                const vt = vowelTotals[v];
                if (vt.total > 0) {
                    vt.accuracy = Math.max(0, Math.min(100, Math.round(((vt.total - vt.misses) / vt.total) * 100)));
                }
            });

            // パズル (roman_puzzle)
            const puzzleGenres = new Set();
            const puzzleWordMisses = {};
            let puzzleShortestTotal = 0;
            let puzzleQuestionsTotal = 0;
            puzzleSessions.forEach(s => {
                if (s.settings && s.settings.genre) puzzleGenres.add(s.settings.genre);
                puzzleShortestTotal += Number(s.settings && s.settings.shortestCount) || 0;
                puzzleQuestionsTotal += Number(s.totalQuestions) || 0;
                Object.entries(s.itemMistakes || {}).forEach(([w, c]) => {
                    puzzleWordMisses[w] = (puzzleWordMisses[w] || 0) + (Number(c) || 0);
                });
            });
            const puzzleTopMisses = Object.entries(puzzleWordMisses)
                .map(([word, count]) => ({ word, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 6);

            const step5Rows = computeRowMapFromSessions(roman0Sessions);
            const step8Rows = computeRowMapFromSessions(roman2Sessions);
            const uraRows = computeRowMapFromSessions(uraSessions, URA_ROW_ORDER, URA_ROW_LABELS);
            const uraMasterRows = computeRowMapFromSessions(uraMasterSessions, URA_ROW_ORDER, URA_ROW_LABELS);

            // 直近のミスが多い文字・キー（EX うら・ローマじつなぎ）
            const uraRecentMissCounts = {};
            uraSessions.slice(-10).forEach(s => {
                Object.entries(s.itemMistakes || {}).forEach(([k, c]) => {
                    const count = Number(c) || 0;
                    if (count > 0) {
                        uraRecentMissCounts[k] = (uraRecentMissCounts[k] || 0) + count;
                    }
                });
            });
            const uraTopMisses = Object.entries(uraRecentMissCounts)
                .map(([key, count]) => ({ key, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 8);

            // 直近のミスが多いキー（EX うら・ローマじマスター）
            const uraMasterRecentMissCounts = {};
            uraMasterSessions.slice(-10).forEach(s => {
                Object.entries(s.itemMistakes || {}).forEach(([k, c]) => {
                    const count = Number(c) || 0;
                    if (count > 0) {
                        uraMasterRecentMissCounts[k] = (uraMasterRecentMissCounts[k] || 0) + count;
                    }
                });
            });
            const uraMasterTopMisses = Object.entries(uraMasterRecentMissCounts)
                .map(([key, count]) => ({ key, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 8);

            // 直近のミスが多い文字・キー（5F〜8F）
            const recentMissCounts = {};
            allRomajiSessions.slice(-10).forEach(s => {
                Object.entries(s.itemMistakes || {}).forEach(([k, c]) => {
                    const count = Number(c) || 0;
                    if (count > 0) {
                        recentMissCounts[k] = (recentMissCounts[k] || 0) + count;
                    }
                });
            });
            const topMisses = Object.entries(recentMissCounts)
                .map(([key, count]) => ({ key, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 10);

            return {
                roman0SessionCount: roman0Sessions.length,
                uraSessionCount: uraSessions.length,
                uraMasterSessionCount: uraMasterSessions.length,
                puzzleSessionCount: puzzleSessions.length,
                roman1SessionCount: roman1Sessions.length,
                roman2SessionCount: roman2Sessions.length,
                vowels: VOWELS.map(v => vowelTotals[v]),
                step5Rows,
                step8Rows,
                uraRows,
                uraMasterRows,
                uraTopMisses,
                uraMasterTopMisses,
                omoteKana: this.getKanaAnalytics('omote', data),
                uraKana: this.getKanaAnalytics('ura', data),
                puzzle: {
                    sessionCount: puzzleSessions.length,
                    genres: Array.from(puzzleGenres),
                    shortestTotal: puzzleShortestTotal,
                    questionsTotal: puzzleQuestionsTotal,
                    topMisses: puzzleTopMisses
                },
                topMisses
            };
        },

        analyzeData(dataArg) {
            const data = normalizeData(dataArg, this._userId);
            const today = nowIso();
            const evaluations = STEP_ORDER.map(id => this.evaluateStep(id, data));
            const passedCount = evaluations.filter(ev => ev.effectivePassed).length;
            const masterCount = evaluations.filter(ev => ev.master).length;
            const perfectCount = evaluations.filter(ev => ev.perfect).length;
            const totalPlays = data.sessions.length;
            const todayPlays = data.sessions.filter(s => isSameLocalDay(s.timestamp, today)).length;
            const totalDurationSec = data.sessions.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);
            const lastActiveAt = data.sessions.length > 0 ? data.sessions[data.sessions.length - 1].timestamp : null;
            const recId = STEP_ORDER.find(id => !this.evaluateStep(id, data).effectivePassed);
            const recommendedStep = recId ? STEPS[recId] : null;

            const alphabet = this.getAlphabetAnalytics(data, 'all');
            const romaji = this.getRomajiAnalytics(data);

            const adviceList = [];
            if (totalPlays === 0 && !evaluations.some(ev => ev.playCount > 0)) {
                adviceList.push({
                    type: 'info',
                    title: 'まだ記録がありません',
                    text: '1だんめ「アルファベット A-Z」から始めてみましょう。「テストデータ比較」タブから5パターンの見え方を確認できます。'
                });
            } else {
                if (alphabet.overcomeList.length > 0) {
                    const names = alphabet.overcomeList.slice(0, 4).map(l => l.char).join('・');
                    adviceList.push({
                        type: 'praise',
                        title: '克服できた文字があります！',
                        text: `以前つまずいていた「${names}」が直近の練習ではミスなくできています。「前より上手になったね！」と声をかけてあげましょう。`
                    });
                }

                if (alphabet.confusionAlerts.length > 0) {
                    const pairs = alphabet.confusionAlerts.slice(0, 3).map(p => p.pair).join('、');
                    adviceList.push({
                        type: 'focus',
                        title: '混同しやすい文字ペアのフォロー',
                        text: `「${pairs}」の付近で間違いが見られます。形の向きや音のちがいを一緒に確認すると定着しやすくなります。`
                    });
                } else if (alphabet.weakList.length > 0) {
                    const weakChars = alphabet.weakList.slice(0, 4).map(l => l.char).join('・');
                    adviceList.push({
                        type: 'focus',
                        title: 'アルファベットで迷いやすい文字',
                        text: `直近では「${weakChars}」で選び直しが多くなっています。5問モードや読み上げヒントで負担少なく反復しましょう。`
                    });
                }

                if (romaji.puzzle.topMisses.length > 0) {
                    const words = romaji.puzzle.topMisses.slice(0, 3).map(m => m.word).join('・');
                    adviceList.push({
                        type: 'focus',
                        title: '6だんめ パズルで迷った単語',
                        text: `「${words}」で綴りの並び替えミスがありました。おてほんガイドONで音とつづりを結びつけると効果的です。`
                    });
                }

                const weakVowels = romaji.vowels.filter(v => v.total >= 5 && v.accuracy !== null && v.accuracy < 80);
                if (weakVowels.length > 0) {
                    const vw = weakVowels.sort((a, b) => a.accuracy - b.accuracy).map(v => `${v.key}（${v.accuracy}%）`).join('・');
                    adviceList.push({
                        type: 'focus',
                        title: '母音キーの確認ポイント',
                        text: `母音「${vw}」の正答率がやや低めです。指の色分けを意識して 7だんめ（ゆっくり）で慣らすのが効果的です。`
                    });
                }

                const weakRows8 = ROW_ORDER.map(rk => romaji.step8Rows[rk]).filter(r => r.tested >= 3 && r.accuracy !== null && r.accuracy < 80);
                if (weakRows8.length > 0) {
                    const rowStr = weakRows8.slice(0, 3).map(r => `${r.label}（${r.accuracy}%）`).join('・');
                    adviceList.push({
                        type: 'focus',
                        title: '8だんめ のおすすめ練習範囲',
                        text: `「${rowStr}」がまだ不安定です。これらの行だけに絞って「ゆっくり」から始めると達成感を得やすくなります。`
                    });
                }

                if (recommendedStep) {
                    adviceList.push({
                        type: 'next',
                        title: '次に取り組むおすすめステップ',
                        text: `現在は ${recommendedStep.number}だんめ「${recommendedStep.title}」の定着をめざす段階です（目安：${recommendedStep.passHintAdult}）。`
                    });
                } else {
                    adviceList.push({
                        type: 'praise',
                        title: '全8だん 達成おめでとうございます！',
                        text: 'すべてのステップで合格基準を達成しました。「はやい」スピード、ヒントOFF、ノーミスモードでさらなる定着に挑戦できます。'
                    });
                }
            }

            const unlockMode = this.getUnlockMode(data);
            const evalById = {};
            evaluations.forEach(ev => {
                ev.unlockInfo = this.getStepUnlockInfo(ev.stepId, data);
                evalById[ev.stepId] = ev;
            });
            const groups = LEARNING_GROUPS.map(g => {
                const gEvals = g.steps.map(id => evalById[id]).filter(Boolean);
                const completedCount = gEvals.filter(ev => ev.effectivePassed).length;
                const isCompleted = completedCount === gEvals.length && gEvals.length > 0;
                const unlocked = gEvals.some(ev => ev.unlockInfo && ev.unlockInfo.unlocked);
                const manualUnlockedAny = gEvals.some(ev => ev.manualUnlocked);
                return {
                    ...g,
                    evaluations: gEvals,
                    unlocked,
                    completedCount,
                    totalCount: gEvals.length,
                    isCompleted,
                    isCurrent: false,
                    manualUnlockedAny
                };
            });
            const currentGroup = groups.find(g => !g.isCompleted) || groups[groups.length - 1];
            if (currentGroup && passedCount < STEP_ORDER.length) {
                currentGroup.isCurrent = true;
            }

            return {
                profileName: data.profileName,
                samplePresetId: data.samplePresetId,
                advancementMode: data.settings.advancementMode || 'auto',
                unlockMode,
                groups,
                updatedAt: data.updatedAt,
                passedCount,
                masterCount,
                perfectCount,
                totalSteps: STEP_ORDER.length,
                totalPlays,
                todayPlays,
                totalDurationSec,
                lastActiveAt,
                recommendedStep,
                evaluations,
                uraEvaluation: this.evaluateExtraStep(URA_STEP_ID, data),
                uraUnlockInfo: this.getUraUnlockInfo(data),
                uraPuzzleEvaluation: this.evaluateExtraStep(URA_PUZZLE_STEP_ID, data),
                uraPuzzleUnlockInfo: this.getUraPuzzleUnlockInfo(data),
                uraMasterEvaluation: this.evaluateExtraStep(URA_MASTER_STEP_ID, data),
                uraMasterUnlockInfo: this.getUraMasterUnlockInfo(data),
                alphabet,
                romaji,
                adviceList: adviceList.slice(0, 5),
                recentSessions: data.sessions.slice(-20).reverse()
            };
        },

        getSupporterSummary(dataArg) {
            return this.analyzeData(dataArg || this.load());
        },

        // ---- テストデータ比較・切替・バックアップ復元 ----
        getSamplePresets() {
            return SAMPLE_PRESETS.slice();
        },

        buildSamplePresetData(presetId) {
            return buildSamplePresetData(presetId, this._userId);
        },

        hasRealDataBackup() {
            return Boolean(this._adapter.load(BACKUP_KEY));
        },

        loadSamplePreset(presetId) {
            const current = this.load();
            if (!current.samplePresetId && (current.sessions.length > 0 || this.hasAnyRecord())) {
                if (!this.hasRealDataBackup()) {
                    this._adapter.save(BACKUP_KEY, current);
                }
            }
            const presetData = buildSamplePresetData(presetId, this._userId);
            return this.save(presetData, { action: 'loadSamplePreset', presetId });
        },

        restoreRealDataFromBackup() {
            const backup = this._adapter.load(BACKUP_KEY);
            if (backup) {
                backup.samplePresetId = null;
                this._adapter.clear(BACKUP_KEY);
                return this.save(backup, { action: 'restoreRealData' });
            }
            this._adapter.clear(this.getStorageKey());
            this._emitChange({ action: 'exitSampleMode' });
            return createEmptyData(this._userId);
        },

        compareSamplePresets() {
            return SAMPLE_PRESETS.map(preset => {
                const presetData = buildSamplePresetData(preset.id, this._userId);
                return {
                    preset,
                    summary: this.analyzeData(presetData)
                };
            });
        },

        // ---- テキスト出力・JSON入出力 ----
        buildTextReport(dataArg) {
            const summary = this.getSupporterSummary(dataArg);
            const name = summary.profileName ? `${summary.profileName} さん` : '学習者';
            const modeLabel = summary.advancementMode === 'manual' ? '補助者の合格スタンプ判定' : 'アプリ自動判定';
            const mins = Math.round(summary.totalDurationSec / 60);
            const lines = [];
            lines.push('【キーボードへのみち 学習のきろく】');
            lines.push(`対象: ${name}`);
            lines.push(`判定モード: ${modeLabel}`);
            lines.push(`到達度: ${summary.passedCount} / ${summary.totalSteps} だん合格`);
            lines.push(`総プレイ回数: ${summary.totalPlays} 回（累計 約${mins}分）`);
            if (summary.recommendedStep) {
                lines.push(`次のおすすめ: ${summary.recommendedStep.number}だんめ ${summary.recommendedStep.title}`);
            } else {
                lines.push('次のおすすめ: 全8だん かんせい！（発展チャレンジ中）');
            }
            lines.push('');
            lines.push('■ ステップ別のようす');
            summary.evaluations.forEach(ev => {
                const stars = '★'.repeat(ev.autoStars) + '☆'.repeat(3 - ev.autoStars);
                const passMark = ev.status === 'perfect'
                    ? '【パーフェクト】'
                    : (ev.status === 'master'
                        ? '【マスター】'
                        : (ev.effectivePassed ? '【合格】' : (ev.playCount > 0 ? '【練習中】' : '【未挑戦】')));
                const best = ev.playCount > 0 ? `最高${ev.bestAccuracy}% / ${ev.playCount}回` : '-';
                lines.push(`${ev.step.number}だんめ ${ev.step.title}: ${passMark} ${stars} (${best})${ev.memo ? ' / メモ: ' + ev.memo : ''}`);
            });

            if (summary.alphabet.overcomeList.length > 0) {
                lines.push('');
                lines.push(`■ 克服できた文字: ${summary.alphabet.overcomeList.map(l => l.char).join(', ')}`);
            }
            if (summary.alphabet.weakList.length > 0) {
                lines.push(`■ 練習中の文字: ${summary.alphabet.weakList.slice(0, 8).map(l => l.char).join(', ')}`);
            }
            if (summary.romaji.puzzle.topMisses.length > 0) {
                lines.push(`■ 6だんめ パズルで迷った単語: ${summary.romaji.puzzle.topMisses.map(m => m.word).join(', ')}`);
            }
            const testedVowels = summary.romaji.vowels.filter(v => v.total > 0);
            if (testedVowels.length > 0) {
                lines.push(`■ 母音の正答率: ${testedVowels.map(v => `${v.key}:${v.accuracy}%`).join(' / ')}`);
            }
            const clearedRows = ROW_ORDER.map(rk => summary.romaji.step8Rows[rk]).filter(r => r.cleared).map(r => r.label);
            if (clearedRows.length > 0) {
                lines.push(`■ 8だんめ クリア行: ${clearedRows.join('・')}`);
            }
            if (summary.uraEvaluation && summary.uraEvaluation.playCount > 0) {
                const ue = summary.uraEvaluation;
                const uMark = ue.status === 'perfect'
                    ? '【パーフェクト】'
                    : (ue.status === 'master'
                        ? '【マスター】'
                        : (ue.effectivePassed ? '【合格】' : '【練習中】'));
                lines.push(`■ EX ${ue.step.title}: ${uMark} クリア ${ue.clearedGroupsCount}/${URA_ROW_ORDER.length}グループ (最高${ue.bestAccuracy}% / ${ue.playCount}回)${ue.memo ? ' / メモ: ' + ue.memo : ''}`);
            }
            if (summary.uraPuzzleEvaluation && summary.uraPuzzleEvaluation.playCount > 0) {
                const upe = summary.uraPuzzleEvaluation;
                const upMark = upe.status === 'perfect'
                    ? '【パーフェクト】'
                    : (upe.status === 'master'
                        ? '【マスター】'
                        : (upe.effectivePassed ? '【合格】' : '【練習中】'));
                lines.push(`■ EX ${upe.step.title}: ${upMark} (最高${upe.bestAccuracy}% / ${upe.playCount}回)${upe.memo ? ' / メモ: ' + upe.memo : ''}`);
            }
            if (summary.uraMasterEvaluation && summary.uraMasterEvaluation.playCount > 0) {
                const ume = summary.uraMasterEvaluation;
                const umMark = ume.status === 'perfect'
                    ? '【パーフェクト】'
                    : (ume.status === 'master'
                        ? '【マスター】'
                        : (ume.effectivePassed ? '【合格】' : '【練習中】'));
                lines.push(`■ EX ${ume.step.title}: ${umMark} クリア ${ume.clearedGroupsCount}/${URA_ROW_ORDER.length}グループ (最高${ume.bestAccuracy}% / ${ume.playCount}回)${ume.memo ? ' / メモ: ' + ume.memo : ''}`);
            }
            return lines.join('\n');
        },

        exportJSON() {
            return JSON.stringify(this.load(), null, 2);
        },

        importJSON(jsonStr) {
            if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
                return { ok: false, error: 'データが空です。' };
            }
            try {
                const parsed = JSON.parse(jsonStr);
                if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sessions)) {
                    return { ok: false, error: '学習記録の形式が正しくありません。' };
                }
                parsed.samplePresetId = null;
                const saved = this.save(parsed, { action: 'import' });
                return { ok: true, data: saved };
            } catch (e) {
                return { ok: false, error: 'JSONの読み込みに失敗しました。' };
            }
        }
    });

    root.ProgressManager = target;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = target;
    }
})(typeof window !== 'undefined' ? window : globalThis);
