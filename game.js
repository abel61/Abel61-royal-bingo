let currentStake = 10;
let ws = null;
let selectedCardId = null;

document.addEventListener('DOMContentLoaded', () => {
    showLandingScreen();
    initializeGlobalMenu();
    initializeAuth();
    
    document.getElementById('get-started-btn')?.addEventListener('click', () => {
        const token = localStorage.getItem('bingo_token');
        if (token) {
            showScreen('stake-screen');
        } else {
            showScreen('register-screen');
        }
    });

    document.getElementById('back-to-landing-btn')?.addEventListener('click', () => {
        showLandingScreen();
    });

    document.getElementById('go-to-register-btn')?.addEventListener('click', () => {
        showScreen('register-screen');
    });

    document.getElementById('do-register-btn')?.addEventListener('click', async () => {
        const username = document.getElementById('reg-name').value;
        const telegramId = document.getElementById('reg-telegram-id').value;
        const password = document.getElementById('reg-password').value;

        if (!username || !telegramId || !password) {
            return modernAlert('እባክዎ ሁሉንም መረጃዎች በትክክል ይሙሉ!');
        }

        try {
            const res = await fetch('/api/request-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, telegramId, password })
            });
            const data = await res.json();
            if (data.success) {
                showScreen('otp-screen');
            } else {
                modernAlert(data.error || 'ስህተት ተከስቷል');
            }
        } catch (e) {
            modernAlert('ከሰርቨር ጋር መገናኘት አልተቻለም');
        }
    });

    document.getElementById('verify-otp-btn')?.addEventListener('click', async () => {
        const otp = document.getElementById('otp-input').value;
        const telegramId = document.getElementById('reg-telegram-id').value;

        if (otp.length !== 6) return modernAlert('እባክዎ ባለ 6 ዲጂት ኮድ ያስገቡ');

        try {
            const res = await fetch('/api/verify-registration', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ telegramId, otp })
            });
            const data = await res.json();
            if (data.success) {
                localStorage.setItem('bingo_token', data.token);
                localStorage.setItem('bingo_user', JSON.stringify(data.user));
                modernAlert('ምዝገባዎ በሚገባ ተጠናቋል!', 'እንኳን ደስ አለዎት');
                showScreen('stake-screen');
            } else {
                modernAlert(data.error || 'የተሳሳተ ኮድ');
            }
        } catch (e) {
            modernAlert('ከሰርቨር ጋር መገናኘት አልተቻለም');
        }
    });

    document.getElementById('start-game-btn')?.addEventListener('click', () => {
        showSelectionScreen();
        initWebSocket();
    });

    document.querySelectorAll('.stake-btn').forEach(btn => {
        btn.onclick = () => {
            if (btn.classList.contains('soon')) return;
            document.querySelectorAll('.stake-btn').forEach(b => b.classList.remove('active-stake'));
            btn.classList.add('active-stake');
            currentStake = parseInt(btn.dataset.stake);
            const stakeValueEl = document.getElementById('current-stake');
            if (stakeValueEl) stakeValueEl.textContent = currentStake;
        };
    });
});

function showLandingScreen() {
    showScreen('landing-screen');
}

function showSelectionScreen() {
    showScreen('selection-screen');
    generateCardGrid();
}

function updateTimerDisplay(timeLeft, status) {
    const timerDisplay = document.querySelector('.time-value');
    if (!timerDisplay) return;

    timerDisplay.textContent = timeLeft + 's';
    
    if (status === 'playing') {
        timerDisplay.style.background = '#888';
        timerDisplay.textContent = 'Playing';
    } else {
        timerDisplay.style.background = '#ff4757';
    }
}

function initMasterGrid() {
    const grid = document.getElementById('master-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 1; i <= 75; i++) {
        const cell = document.createElement('div');
        cell.className = 'master-cell';
        cell.id = `master-num-${i}`;
        cell.textContent = i;
        grid.appendChild(cell);
    }
}

function renderPlayerCard(cardId) {
    const grid = document.getElementById('player-bingo-card');
    if (!grid || !BINGO_CARDS[cardId]) return;
    
    grid.innerHTML = '';
    const cardData = BINGO_CARDS[cardId];
    
    cardData.forEach((row) => {
        row.forEach((num) => {
            const cell = document.createElement('div');
            cell.className = 'bingo-cell';
            if (num === 0) {
                cell.textContent = 'FREE';
                cell.classList.add('marked', 'free-space');
            } else {
                cell.textContent = num;
            }
            grid.appendChild(cell);
        });
    });
}

function updateCalledNumbers(num, allCalled) {
    const lastNumEl = document.getElementById('last-number');
    const lastLetterEl = document.getElementById('last-letter');
    if (lastNumEl && lastLetterEl) {
        lastNumEl.textContent = num;
        lastLetterEl.textContent = getLetter(num);
    }

    const masterCell = document.getElementById(`master-num-${num}`);
    if (masterCell) masterCell.classList.add('called');

    const prev1 = document.getElementById('prev-called-1');
    const prev2 = document.getElementById('prev-called-2');
    if (allCalled.length > 1 && prev1) {
        const p1 = allCalled[allCalled.length - 2];
        prev1.textContent = getLetter(p1) + p1;
    }
    if (allCalled.length > 2 && prev2) {
        const p2 = allCalled[allCalled.length - 3];
        prev2.textContent = getLetter(p2) + p2;
    }

    const countEl = document.getElementById('called-count');
    if (countEl) countEl.textContent = `${allCalled.length}/75`;

    const cells = document.querySelectorAll('.bingo-cell');
    cells.forEach(cell => {
        const cellValue = cell.textContent.trim();
        if (cellValue !== 'FREE' && parseInt(cellValue) === num) {
            cell.classList.add('marked');
        }
    });

    // Auto-check for win after marking
    if (selectedCardId && checkWin(selectedCardId, allCalled)) {
        const bingoBtn = document.getElementById('bingo-btn');
        if (bingoBtn) {
            bingoBtn.classList.add('blink-alert');
            bingoBtn.disabled = false;
        }
    }
}

function getLetter(num) {
    if (num <= 15) return 'B';
    if (num <= 30) return 'I';
    if (num <= 45) return 'N';
    if (num <= 60) return 'G';
    return 'O';
}

function generateCardGrid() {
    const grid = document.getElementById('card-selection-grid');
    if (!grid) return;
    
    grid.innerHTML = '';
    for (let i = 1; i <= 100; i++) {
        const btn = document.createElement('div');
        btn.className = 'card-item';
        btn.textContent = i;
        if (selectedCardId === i) btn.classList.add('selected');
        btn.onclick = () => showCardPreview(i);
        grid.appendChild(btn);
    }
}

function modernAlert(message, title = 'Chewatabingo') {
    const overlay = document.createElement('div');
    overlay.className = 'modern-alert-overlay';
    overlay.innerHTML = `
        <div class="modern-alert">
            <h3>${title}</h3>
            <p>${message}</p>
            <button class="modern-alert-btn">OK</button>
        </div>
    `;
    document.body.appendChild(overlay);
    return new Promise((resolve) => {
        overlay.querySelector('.modern-alert-btn').onclick = () => {
            document.body.removeChild(overlay);
            resolve();
        };
    });
}

function showCardPreview(cardId) {
    const modal = document.getElementById('card-preview-modal');
    const title = document.getElementById('preview-card-title');
    const grid = document.getElementById('preview-card-grid');
    if (!modal || !BINGO_CARDS[cardId]) return;
    title.textContent = `Card #${cardId}`;
    grid.innerHTML = '';
    const cardData = BINGO_CARDS[cardId];
    cardData.forEach(row => {
        row.forEach(num => {
            const cell = document.createElement('div');
            cell.className = 'preview-cell';
            cell.textContent = num === 0 ? 'FREE' : num;
            grid.appendChild(cell);
        });
    });
    modal.style.display = 'flex';
    document.getElementById('preview-confirm-btn').onclick = async () => {
        modal.style.display = 'none';
        selectedCardId = cardId;
        
        const cardItems = document.querySelectorAll('.card-item');
        cardItems.forEach(item => {
            item.classList.remove('selected');
            if (parseInt(item.textContent) === cardId) {
                item.classList.add('selected');
            }
        });

        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'select_card', cardId: cardId }));
        }
        await modernAlert(`ካርድ #${cardId} ተይዟል! አሁን መጫወት ይችላሉ።`, 'ተመርጧል');
    };
    document.getElementById('preview-back-btn').onclick = () => {
        modal.style.display = 'none';
    };
}

function initializeGlobalMenu() {
    const trigger = document.getElementById('menu-trigger');
    const closeBtn = document.getElementById('close-menu');
    const menu = document.getElementById('side-menu');
    if (trigger && menu) trigger.onclick = () => menu.classList.add('active');
    if (closeBtn && menu) closeBtn.onclick = () => menu.classList.remove('active');
    document.querySelectorAll('.menu-item').forEach(item => {
        item.onclick = () => {
            const target = item.dataset.target;
            if (target === 'profile') { showScreen('profile-screen'); loadProfile(); }
            else if (target === 'wallet') showScreen('wallet-screen');
            menu.classList.remove('active');
        };
    });
}

function showScreen(screenId) {
    const screens = ['landing-screen', 'stake-screen', 'register-screen', 'otp-screen', 'selection-screen', 'profile-screen', 'wallet-screen', 'game-screen', 'auth-screen'];
    screens.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = (id === screenId) ? 'flex' : 'none';
    });
}

function initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${window.location.host}`);
    ws.onopen = () => {
        const user = JSON.parse(localStorage.getItem('bingo_user')) || { 
            id: 'anon_' + Math.random().toString(36).substr(2, 9),
            username: 'Guest_' + Math.floor(Math.random() * 1000)
        };
        ws.send(JSON.stringify({ type: 'init', userId: user.id, username: user.username }));
        if (selectedCardId) ws.send(JSON.stringify({ type: 'select_card', cardId: selectedCardId }));
    };
    ws.onmessage = (event) => {
        console.log('WS Received:', event.data);
        const data = JSON.parse(event.data);
        if (data.type === 'timer') updateTimerDisplay(data.timeLeft, data.status);
        else if (data.type === 'bingo_rejected') {
            hideCheckingOverlay();
            modernAlert(data.reason, 'ውድቅ ተደርጓል');
        }
        else if (data.type === 'number_called') {
            updateCalledNumbers(data.number, data.allCalled);
        } else if (data.type === 'game_start') {
            hideCheckingOverlay();
            if (selectedCardId) {
                showScreen('game-screen');
                initMasterGrid();
                renderPlayerCard(selectedCardId);
                const bingoBtn = document.getElementById('bingo-btn');
                if (bingoBtn) {
                    bingoBtn.classList.remove('blink-alert');
                    bingoBtn.disabled = false;
                    bingoBtn.onclick = () => {
                        if (ws && ws.readyState === WebSocket.OPEN) {
                            ws.send(JSON.stringify({ type: 'call_bingo' }));
                        }
                    };
                }
            }
        } else if (data.type === 'game_end') {
            hideCheckingOverlay();
            showSelectionScreen();
            selectedCardId = null;
            modernAlert('Game finished! Select your card for the next round.', 'Round Over');
        } else if (data.type === 'bingo_checking') {
            showCheckingOverlay(data.username);
        } else if (data.type === 'bingo_check_failed') {
            hideCheckingOverlay();
        } else if (data.type === 'winner') {
            console.log('WINNER DATA RECEIVED:', data);
            
            // Clear any existing winners
            const oldWinnerModal = document.getElementById('winner-modal');
            if (oldWinnerModal) oldWinnerModal.remove();

            hideCheckingOverlay();
            
            // Highlight winning numbers on the card
            if (data.winLines) {
                data.winLines.forEach(line => {
                    line.cells.forEach(cellPos => {
                        const cell = document.querySelector(`.player-card-cell[data-row="${cellPos.r}"][data-col="${cellPos.c}"]`);
                        if (cell) cell.classList.add('winner-cell');
                    });
                });
            }
            
            confetti({ particleCount: 200, spread: 80, origin: { y: 0.6 } });
            showWinnerModal(data);
        }
    };
}

function showCheckingOverlay(username) {
    let overlay = document.getElementById('checking-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'checking-overlay';
        overlay.className = 'winner-modal-overlay'; // Reuse styling
        overlay.innerHTML = `
            <div class="winner-card checking-card">
                <div class="checking-spinner"></div>
                <h2 class="winner-title" style="color: #00c8ff;">CHECKING...</h2>
                <p style="color: white; font-size: 1.2em;">${username} ቢንጎ ብሏል! ሲስተሙ እያረጋገጠ ነው...</p>
            </div>
        `;
        document.body.appendChild(overlay);
    }
}

function hideCheckingOverlay() {
    const overlay = document.getElementById('checking-overlay');
    if (overlay) overlay.remove();
}

function showWinnerModal(data) {
    // Highlight winning lines on current player card if they are the winner
    if (selectedCardId === data.cardId) {
        const cells = document.querySelectorAll('.bingo-cell');
        data.winLines.forEach(line => {
            line.cells.forEach(pos => {
                const index = pos.r * 5 + pos.c;
                if (cells[index]) {
                    cells[index].classList.add('win-blink');
                }
            });
        });
    }

    const overlay = document.createElement('div');
    overlay.className = 'winner-modal-overlay';
    overlay.innerHTML = `
        <div class="winner-card">
            <div class="winner-crown">👑</div>
            <h2 class="winner-title">BINGO WINNER!</h2>
            <div class="winner-info">
                <div class="winner-field">
                    <span class="field-label">PLAYER</span>
                    <span class="field-value">${data.username}</span>
                </div>
                <div class="winner-field">
                    <span class="field-label">CARD #</span>
                    <span class="field-value">${data.cardId}</span>
                </div>
                <div class="winner-field prize">
                    <span class="field-label">PRIZE</span>
                    <span class="field-value">${data.prize} ETB</span>
                </div>
            </div>
            <div class="winner-preview-card" id="winner-preview-card"></div>
            <button class="winner-close-btn">Continue</button>
        </div>
    `;
    document.body.appendChild(overlay);

    // Render a small preview of the winning card
    const previewContainer = overlay.querySelector('#winner-preview-card');
    const cardData = BINGO_CARDS[data.cardId];
    cardData.forEach((row, r) => {
        row.forEach((num, c) => {
            const cell = document.createElement('div');
            cell.className = 'mini-cell';
            if (num === 0) cell.classList.add('free');
            
            // Check if this cell is part of a win line
            const isWinCell = data.winLines.some(line => 
                line.cells.some(pos => pos.r === r && pos.c === c)
            );
            if (isWinCell) cell.classList.add('win');
            
            cell.textContent = num === 0 ? 'F' : num;
            previewContainer.appendChild(cell);
        });
    });

    overlay.querySelector('.winner-close-btn').onclick = () => {
        document.body.removeChild(overlay);
        showSelectionScreen();
    };
}

function checkWin(cardId, markedNumbers) {
    const cardData = BINGO_CARDS[cardId];
    if (!cardData) return false;
    const isMarked = (r, c) => {
        const num = cardData[r][c];
        return num === 0 || markedNumbers.includes(num);
    };
    for (let r = 0; r < 5; r++) {
        let win = true;
        for (let c = 0; c < 5; c++) if (!isMarked(r, c)) { win = false; break; }
        if (win) return true;
    }
    for (let c = 0; c < 5; c++) {
        let win = true;
        for (let r = 0; r < 5; r++) if (!isMarked(r, c)) { win = false; break; }
        if (win) return true;
    }
    let d1 = true, d2 = true;
    for (let i = 0; i < 5; i++) {
        if (!isMarked(i, i)) d1 = false;
        if (!isMarked(i, 4 - i)) d2 = false;
    }
    if (d1 || d2) return true;
    if (isMarked(0, 0) && isMarked(0, 4) && isMarked(4, 0) && isMarked(4, 4)) return true;
    if (isMarked(1, 2) && isMarked(3, 2) && isMarked(2, 1) && isMarked(2, 3)) return true;
    return false;
}

function initializeAuth() {
    const logoutBtn = document.getElementById('logout-menu-item');
    if (logoutBtn) {
        logoutBtn.onclick = () => {
            localStorage.removeItem('bingo_token');
            localStorage.removeItem('bingo_user');
            location.reload();
        };
    }
    
    const token = localStorage.getItem('bingo_token');
    if (token) {
        loadProfile();
    }
}

async function loadProfile() {
    const token = localStorage.getItem('bingo_token');
    if (!token) return;
    try {
        const res = await fetch('/api/profile', { headers: { 'Authorization': `Bearer ${token}` } });
        if (res.ok) {
            const user = await res.json();
            const usernameEl = document.getElementById('profile-username-header');
            const balanceEl = document.getElementById('profile-balance');
            const walletValueEl = document.getElementById('main-wallet-value');
            const walletBalanceEl = document.getElementById('wallet-balance-value');
            
            if (usernameEl) usernameEl.textContent = user.username;
            if (balanceEl) balanceEl.textContent = user.balance + ' ETB';
            if (walletValueEl) walletValueEl.textContent = user.balance;
            if (walletBalanceEl) walletBalanceEl.textContent = user.balance;
            
            const avatarLetter = document.getElementById('profile-avatar-letter');
            if (avatarLetter && user.username) avatarLetter.textContent = user.username[0].toUpperCase();
        }
    } catch (e) {
        console.error('Failed to load profile', e);
    }
}