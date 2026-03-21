// Conectar con Socket.IO
const socket = io();

// Estado de la aplicación
const appState = {
    currentUser: null,
    roomId: null,
    restaurants: [],
    currentCardIndex: 0,
    isSwiping: false
};

// Elementos del DOM
const screens = {
    setup: document.getElementById('setup-screen'),
    entry: document.getElementById('entry-screen'),
    waiting: document.getElementById('waiting-screen'),
    countdown: document.getElementById('countdown-screen'),
    game: document.getElementById('game-screen'),
    stats: document.getElementById('stats-screen'),
    winner: document.getElementById('winner-screen')
};

const elements = {
    creatorNameInput: document.getElementById('creator-name-input'),
    createRoomBtn: document.getElementById('create-room-btn'),
    sizeBtns: document.querySelectorAll('.size-btn'),
    filterTags: document.querySelectorAll('.filter-tag'),
    getLocationBtn: document.getElementById('get-location-btn'),
    locationText: document.getElementById('location-text'),
    radiusSlider: document.getElementById('radius-slider'),
    radiusValue: document.getElementById('radius-value'),

    nameInput: document.getElementById('name-input'),
    joinBtn: document.getElementById('join-btn'),
    shareLink: document.getElementById('share-link'),
    copyBtn: document.getElementById('copy-btn'),
    countdownNumber: document.getElementById('countdown-number'),
    cardsStack: document.getElementById('cards-stack'),
    cardsRemaining: document.getElementById('cards-remaining'),
    noCardsMessage: document.getElementById('no-cards-message'),
    likeBtn: document.getElementById('like-btn'),
    dislikeBtn: document.getElementById('dislike-btn'),
    statsList: document.getElementById('stats-list'),
    finalVoteBtn: document.getElementById('final-vote-btn'),
    moreOptionsBtn: document.getElementById('more-options-btn'),
    winnerCard: document.getElementById('winner-card'),
    newSessionBtn: document.getElementById('new-session-btn'),
    disconnectOverlay: document.getElementById('disconnect-overlay'),
    backHomeBtn: document.getElementById('back-home-btn')
};

// UTILIDADES
function showScreen(screenName) {
    Object.values(screens).forEach(screen => {
        screen.classList.remove('active');
    });
    screens[screenName].classList.add('active');
}

function getURLParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

// EVENTOS DE SOCKET.IO
socket.on('connect', () => {
    console.log('✅ Conectado al servidor');
});

socket.on('waiting', (data) => {
    appState.roomId = data.roomId;

    // Generar la URL de invitación basada en el origen actual
    const localShareLink = `${window.location.origin}${window.location.pathname}?room=${data.roomId}`;
    if (elements.shareLink) elements.shareLink.value = localShareLink;

    // Actualizar la barra de direcciones del navegador
    window.history.replaceState(null, '', `?room=${data.roomId}`);

    showScreen('waiting');

    if (data.totalPlayers) {
        const remaining = data.totalPlayers - data.currentPlayers;
        const subtitle = document.querySelector('.waiting-subtitle');
        if (subtitle) {
            subtitle.textContent = `Falta(n) ${remaining} persona(s) por unirse. Comparte el enlace:`;
        }
    }
});

socket.on('room:update', (data) => {
    if (data.totalPlayers) {
        const remaining = data.totalPlayers - data.currentPlayers;
        const subtitle = document.querySelector('.waiting-subtitle');
        if (subtitle) {
            subtitle.textContent = `Falta(n) ${remaining} persona(s) por unirse. Comparte el enlace:`;
        }
    }
});

socket.on('room:ready', (data) => {
    appState.restaurants = data.restaurants;
    startCountdown();
});

socket.on('game:finished', (data) => {
    showStatsScreen(data.stats, data.creatorId);
});

socket.on('game:winner', (data) => {
    showWinnerScreen(data.restaurant);
});

socket.on('game:reset', (data) => {
    appState.restaurants = data.restaurants;
    appState.currentCardIndex = 0;
    showScreen('game');
    renderCards();
});

socket.on('player:disconnected', () => {
    elements.disconnectOverlay.classList.add('active');
});

socket.on('error', (data) => {
    alert(data.message);
});

// FASE 0: SETUP (CREADOR)
let selectedGroupSize = 2;
let selectedTags = new Set();

if (elements.sizeBtns) {
    elements.sizeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.sizeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedGroupSize = parseInt(btn.dataset.size);
        });
    });
}

if (elements.filterTags) {
    elements.filterTags.forEach(tag => {
        tag.addEventListener('click', () => {
            const value = tag.dataset.tag;
            if (selectedTags.has(value)) {
                selectedTags.delete(value);
                tag.classList.remove('active');
            } else {
                selectedTags.add(value);
                tag.classList.add('active');
            }
        });
    });
}

let userLocation = null;

if (elements.getLocationBtn) {
    elements.getLocationBtn.addEventListener('click', () => {
        if (!navigator.geolocation) {
            alert("Tu navegador no soporta geolocalización");
            return;
        }

        elements.locationText.textContent = "Buscando...";
        elements.getLocationBtn.disabled = true;

        navigator.geolocation.getCurrentPosition(
            (position) => {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                elements.locationText.textContent = "Ubicación encontrada ✓";
                elements.getLocationBtn.classList.remove('btn-secondary');
                elements.getLocationBtn.style.backgroundColor = "var(--color-success)";
                elements.getLocationBtn.style.color = "white";
            },
            (error) => {
                alert("Error al obtener ubicación. Asegúrate de dar permisos.");
                elements.locationText.textContent = "Usar mi ubicación actual";
                elements.getLocationBtn.disabled = false;
            }
        );
    });
}

if (elements.radiusSlider) {
    elements.radiusSlider.addEventListener('input', (e) => {
        elements.radiusValue.textContent = `${e.target.value} km`;
    });
}

if (elements.creatorNameInput) {
    elements.creatorNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            elements.createRoomBtn.click();
        }
    });
}

if (elements.createRoomBtn) {
    elements.createRoomBtn.addEventListener('click', () => {
        const name = elements.creatorNameInput.value.trim();
        if (!name) {
            alert('Por favor escribe tu nombre');
            return;
        }

        appState.currentUser = name;

        socket.emit('user:join', {
            name,
            groupSize: selectedGroupSize,
            dislikedTags: Array.from(selectedTags),
            location: userLocation,
            radius: elements.radiusSlider ? parseInt(elements.radiusSlider.value) : 2
        });
    });
}

// FASE 1: ENTRADA (INVITADOS)
elements.nameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        elements.joinBtn.click();
    }
});

elements.joinBtn.addEventListener('click', () => {
    const name = elements.nameInput.value.trim();

    if (!name) {
        alert('Por favor escribe tu nombre');
        return;
    }

    appState.currentUser = name;
    const roomId = getURLParam('room');

    socket.emit('user:join', { name, roomId });
});

// FASE 2: ESPERA
elements.copyBtn.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(elements.shareLink.value);
        const originalText = elements.copyBtn.querySelector('#copy-text').textContent;
        elements.copyBtn.querySelector('#copy-text').textContent = '¡Copiado!';

        setTimeout(() => {
            elements.copyBtn.querySelector('#copy-text').textContent = originalText;
        }, 2000);
    } catch (err) {
        elements.shareLink.select();
        document.execCommand('copy');
    }
});

// FASE 3: CUENTA REGRESIVA
function startCountdown() {
    showScreen('countdown');
    let count = 3;

    const interval = setInterval(() => {
        count--;
        elements.countdownNumber.textContent = count;
        elements.countdownNumber.style.animation = 'none';
        setTimeout(() => {
            elements.countdownNumber.style.animation = '';
        }, 10);

        if (count === 0) {
            clearInterval(interval);
            setTimeout(() => {
                showScreen('game');
                renderCards();
            }, 500);
        }
    }, 1000);
}

// FASE 4: JUEGO (SWIPE)
function renderCards() {
    elements.cardsStack.innerHTML = '';
    elements.noCardsMessage.classList.remove('active');

    const remainingCards = appState.restaurants.slice(appState.currentCardIndex);
    elements.cardsRemaining.textContent = remainingCards.length;

    if (remainingCards.length === 0) {
        elements.noCardsMessage.classList.add('active');
        return;
    }

    // Renderizar las próximas 3 cartas
    for (let i = Math.min(3, remainingCards.length) - 1; i >= 0; i--) {
        const restaurant = remainingCards[i];
        const card = createCard(restaurant, i);
        elements.cardsStack.appendChild(card);
    }

    // Agregar swipe a la carta superior
    const topCard = elements.cardsStack.lastElementChild;
    if (topCard) {
        initSwipe(topCard);
    }
}

function createCard(restaurant, index) {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.restaurantId = restaurant.id;
    card.style.zIndex = 100 - index;
    card.style.transform = `scale(${1 - index * 0.05}) translateY(${index * -10}px)`;

    card.innerHTML = `
        <img src="${restaurant.image}" alt="${restaurant.name}" class="card-image">
        <div class="card-content">
            <div class="card-header">
                <h3 class="card-title">${restaurant.name}</h3>
                <div class="card-rating">
                    ⭐ ${restaurant.rating}
                </div>
            </div>
            <p class="card-description">${restaurant.description}</p>
            <div class="card-tags">
                ${restaurant.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                <span class="tag">${restaurant.priceRange}</span>
            </div>
        </div>
        <div class="card-overlay nope">NOPE</div>
        <div class="card-overlay like">LIKE</div>
    `;

    return card;
}

function initSwipe(card) {
    const hammer = new Hammer(card, {
        recognizers: [
            [Hammer.Pan, { direction: Hammer.DIRECTION_HORIZONTAL }]
        ]
    });

    hammer.on('pan', (e) => {
        if (appState.isSwiping) return;

        card.style.transition = 'none';
        card.style.transform = `translateX(${e.deltaX}px) translateY(${e.deltaY}px) rotate(${e.deltaX * 0.05}deg)`;

        // Mostrar overlay según dirección
        if (e.deltaX > 50) {
            card.classList.add('swiping-right');
            card.classList.remove('swiping-left');
        } else if (e.deltaX < -50) {
            card.classList.add('swiping-left');
            card.classList.remove('swiping-right');
        } else {
            card.classList.remove('swiping-left', 'swiping-right');
        }
    });

    hammer.on('panend', (e) => {
        if (appState.isSwiping) return;

        card.style.transition = 'transform 0.3s ease';

        if (Math.abs(e.deltaX) > 120) {
            // Swipe válido
            const direction = e.deltaX > 0 ? 'right' : 'left';
            swipeCard(card, direction);
        } else {
            // Volver a posición original
            card.style.transform = '';
            card.classList.remove('swiping-left', 'swiping-right');
        }
    });
}

function swipeCard(card, direction) {
    appState.isSwiping = true;
    const restaurantId = parseInt(card.dataset.restaurantId);

    // Animación de salida
    const multiplier = direction === 'right' ? 1 : -1;
    card.style.transform = `translateX(${multiplier * 1000}px) rotate(${multiplier * 30}deg)`;

    // Emitir evento
    if (direction === 'right') {
        socket.emit('swipe:right', { restaurantId });
    } else {
        socket.emit('swipe:left', { restaurantId });
    }

    // Siguiente carta
    setTimeout(() => {
        card.remove();
        appState.currentCardIndex++;
        appState.isSwiping = false;
        renderCards();
    }, 300);
}

// Botones de acción
elements.likeBtn.addEventListener('click', () => {
    const topCard = elements.cardsStack.lastElementChild;
    if (topCard && !appState.isSwiping) {
        swipeCard(topCard, 'right');
    }
});

elements.dislikeBtn.addEventListener('click', () => {
    const topCard = elements.cardsStack.lastElementChild;
    if (topCard && !appState.isSwiping) {
        swipeCard(topCard, 'left');
    }
});


// FASE 5: ESTADÍSTICAS
function showStatsScreen(stats, creatorId) {
    elements.statsList.innerHTML = '';

    // Si el usuario actual es el creador de la sala
    const isCreator = socket.id === creatorId;
    const subtitle = document.getElementById('stats-subtitle');

    if (isCreator) {
        subtitle.textContent = "Eres el creador. Haz clic en un restaurante ganador.";
        subtitle.style.color = "var(--color-primary)";
        subtitle.style.fontWeight = "600";
    } else {
        subtitle.textContent = "Esperando a que el creador elija el ganador...";
        subtitle.style.color = "var(--color-text-secondary)";
        subtitle.style.fontWeight = "normal";
    }

    stats.forEach((item) => {
        const div = document.createElement('div');
        div.className = 'stat-item';

        if (isCreator) {
            div.classList.add('clickable');
            div.addEventListener('click', () => {
                socket.emit('game:select_winner', { restaurantId: item.restaurant.id });
            });
        }

        div.innerHTML = `
            <img src="${item.restaurant.image}" alt="${item.restaurant.name}" class="stat-image">
            <div class="stat-info">
                <div class="stat-name">${item.restaurant.name}</div>
                <div class="stat-tags">${item.restaurant.tags.join(' ')}</div>
            </div>
            <div class="stat-votes">
                ❤️ ${item.votes}<span>/${item.total}</span>
            </div>
        `;
        elements.statsList.appendChild(div);
    });

    showScreen('stats');
}

// FASE 6: GANADOR
function showWinnerScreen(restaurant) {
    elements.winnerCard.innerHTML = `
        <h3 class="match-card-title">${restaurant.name}</h3>
        <div class="match-card-rating">⭐ ${restaurant.rating}</div>
        <p class="match-card-description">${restaurant.description}</p>
        <div class="match-card-tags">
            ${restaurant.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
            <span class="tag">${restaurant.priceRange}</span>
        </div>
    `;

    showScreen('winner');
}

if (elements.newSessionBtn) {
    elements.newSessionBtn.addEventListener('click', () => {
        socket.emit('reset');
    });
}

if (elements.finalVoteBtn) {
    elements.finalVoteBtn.addEventListener('click', () => {
        socket.emit('game:final_vote');
    });
}

if (elements.moreOptionsBtn) {
    elements.moreOptionsBtn.addEventListener('click', () => {
        socket.emit('game:more_options');
    });
}

// DESCONEXIÓN
elements.backHomeBtn.addEventListener('click', () => {
    location.reload();
});

// INIT
if (getURLParam('room')) {
    showScreen('entry');
    elements.nameInput.focus();
} else {
    showScreen('setup');
    if (elements.creatorNameInput) elements.creatorNameInput.focus();
}