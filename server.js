const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;

// Servir archivos estáticos
app.use(express.static('public'));

// Datos de ejemplo de restaurantes
const restaurants = [
    {
        id: 1,
        name: "La Trattoria Italiana",
        image: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&h=600&fit=crop",
        rating: 4.5,
        tags: ["#Italiana", "#Pasta", "#Romántico"],
        priceRange: "$$",
        description: "Auténtica cocina italiana con ambiente acogedor",
        lat: 40.4168, lng: -3.7038 // Cerca de Sol, Madrid
    },
    {
        id: 2,
        name: "Sushi Zen",
        image: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=800&h=600&fit=crop",
        rating: 4.8,
        tags: ["#Japonesa", "#Sushi", "#Premium"],
        priceRange: "$$$",
        description: "Sushi fresco y sake premium",
        lat: 40.4200, lng: -3.7000 // Chueca
    },
    {
        id: 3,
        name: "Burger House",
        image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&h=600&fit=crop",
        rating: 4.3,
        tags: ["#Hamburguesas", "#Casual", "#Barato"],
        priceRange: "$",
        description: "Las mejores hamburguesas artesanales de la ciudad",
        lat: 40.4300, lng: -3.6800 // Salamanca
    },
    {
        id: 4,
        name: "Taco Fiesta",
        image: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&h=600&fit=crop",
        rating: 4.6,
        tags: ["#Mexicana", "#Tacos", "#Picante"],
        priceRange: "$",
        description: "Tacos auténticos y margaritas increíbles",
        lat: 40.4100, lng: -3.7100 // La Latina
    },
    {
        id: 5,
        name: "Le Petit Bistro",
        image: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800&h=600&fit=crop",
        rating: 4.7,
        tags: ["#Francesa", "#Elegante", "#Vino"],
        priceRange: "$$$$",
        description: "Cocina francesa contemporánea",
        lat: 40.4500, lng: -3.6900 // Nuevos Ministerios
    },
    {
        id: 6,
        name: "Wok Express",
        image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=800&h=600&fit=crop",
        rating: 4.4,
        tags: ["#China", "#Rápido", "#Económico"],
        priceRange: "$",
        description: "Comida china rápida y deliciosa",
        lat: 40.4000, lng: -3.7000 // Arganzuela
    },
    {
        id: 7,
        name: "Steakhouse Prime",
        image: "https://images.unsplash.com/photo-1558030006-450675393462?w=800&h=600&fit=crop",
        rating: 4.9,
        tags: ["#Carnes", "#Premium", "#Lujo"],
        priceRange: "$$$$",
        description: "Cortes premium y vinos selectos",
        lat: 40.4600, lng: -3.6800 // Chamartín
    },
    {
        id: 8,
        name: "Pizza Napoli",
        image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&h=600&fit=crop",
        rating: 4.5,
        tags: ["#Pizza", "#Italiana", "#Familiar"],
        priceRange: "$$",
        description: "Pizza al horno de leña estilo napolitano",
        lat: 40.4250, lng: -3.7150 // Moncloa
    },
    {
        id: 9,
        name: "Veggie Paradise",
        image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&h=600&fit=crop",
        rating: 4.6,
        tags: ["#Vegano", "#Saludable", "#Ecológico"],
        priceRange: "$$",
        description: "Opciones veganas creativas y deliciosas",
        lat: 40.4150, lng: -3.6950 // Letras
    },
    {
        id: 10,
        name: "Ramen Station",
        image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800&h=600&fit=crop",
        rating: 4.7,
        tags: ["#Japonesa", "#Ramen", "#Comfort"],
        priceRange: "$$",
        description: "Ramen tradicional con caldo casero",
        lat: 40.4180, lng: -3.7050 // Callao
    },
    {
        id: 11,
        name: "La Parrilla Argentina",
        image: "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&h=600&fit=crop",
        rating: 4.8,
        tags: ["#Carnes", "#Argentina", "#BBQ"],
        priceRange: "$$$",
        description: "Auténtico asado argentino y empanadas",
        lat: 40.4350, lng: -3.6950 // Chamberí
    },
    {
        id: 12,
        name: "Curry Express",
        image: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&h=600&fit=crop",
        rating: 4.5,
        tags: ["#India", "#Picante", "#Curry"],
        priceRange: "$",
        description: "Sabores de la India directos a tu mesa",
        lat: 40.3950, lng: -3.7150 // Usera
    },
    {
        id: 13,
        name: "El Rincón de la Tapas",
        image: "https://images.unsplash.com/photo-1515443961218-a51367888e4b?w=800&h=600&fit=crop",
        rating: 4.6,
        tags: ["#Española", "#Tapas", "#Vino"],
        priceRange: "$$",
        description: "Las mejores tapas y raciones importadas",
        lat: 40.4120, lng: -3.7080 // Latina
    },
    {
        id: 14,
        name: "Vegan Burger Club",
        image: "https://images.unsplash.com/photo-1520072959219-c595dc870360?w=800&h=600&fit=crop",
        rating: 4.4,
        tags: ["#Vegano", "#Hamburguesas", "#PlantBased"],
        priceRange: "$$",
        description: "Hamburguesas 100% vegetales",
        lat: 40.4220, lng: -3.7020 // Malasaña
    },
    {
        id: 15,
        name: "Pizzería Roma",
        image: "https://images.unsplash.com/photo-1604382355076-af4b0eb60143?w=800&h=600&fit=crop",
        rating: 4.3,
        tags: ["#Pizza", "#Italiana", "#Casual"],
        priceRange: "$",
        description: "Pizza al corte al estilo romano",
        lat: 40.4450, lng: -3.6850 // Cruz del Rayo
    },
    {
        id: 16,
        name: "Sushi Go",
        image: "https://images.unsplash.com/photo-1611143669185-af224c5e3252?w=800&h=600&fit=crop",
        rating: 4.5,
        tags: ["#Japonesa", "#Sushi", "#Rápido"],
        priceRange: "$",
        description: "Sushi para llevar rápido y económico",
        lat: 40.4050, lng: -3.7050 // Embajadores
    },
    {
        id: 17,
        name: "Casa Mexicana",
        image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=800&h=600&fit=crop",
        rating: 4.7,
        tags: ["#Mexicana", "#Tradicional", "#Familiar"],
        priceRange: "$$",
        description: "Platillos mexicanos tradicionales de la abuela",
        lat: 40.4280, lng: -3.6880 // Recoletos
    },
    {
        id: 18,
        name: "Bao Bar",
        image: "https://images.unsplash.com/photo-1560158937-2eec305417ab?w=800&h=600&fit=crop",
        rating: 4.8,
        tags: ["#China", "#AsianFusion", "#Baos"],
        priceRange: "$$",
        description: "Baos artesanales y cócteles asiáticos",
        lat: 40.4190, lng: -3.6990 // Justicia
    },
    {
        id: 19,
        name: "The Green Bowl",
        image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&h=600&fit=crop",
        rating: 4.6,
        tags: ["#Saludable", "#Bowls", "#Vegano"],
        priceRange: "$$",
        description: "Bowls saludables y nutritivos a tu gusto",
        lat: 40.4320, lng: -3.7020 // Bilbao
    },
    {
        id: 20,
        name: "Kebab Master",
        image: "https://images.unsplash.com/photo-1529853903180-87a71e2ef63a?w=800&h=600&fit=crop",
        rating: 4.2,
        tags: ["#Kebab", "#Rápido", "#Centro"],
        priceRange: "$",
        description: "El clásico kebab que nunca falla",
        lat: 40.4170, lng: -3.7040 // Centro
    }
];

// Calcular distancia (Haversine en km)
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Radio de la Tierra en km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

// Estado de las salas
const rooms = new Map();

// Generar ID único para sala
function generateRoomId() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Gestión de conexiones
io.on('connection', (socket) => {
    console.log(`🔌 Nueva conexión: ${socket.id}`);

    // Usuario se une con su nombre
    socket.on('user:join', (data) => {
        const { name, roomId, groupSize, dislikedTags, location, radius } = data;

        let room;

        // Si proporciona roomId, intenta unirse a esa sala
        if (roomId) {
            room = rooms.get(roomId);

            if (!room) {
                socket.emit('error', { message: 'Sala no encontrada' });
                return;
            }

            if (room.players.length >= room.groupSize) {
                socket.emit('error', { message: 'Sala llena' });
                return;
            }
            socket.roomId = roomId;
        } else {
            // Crear nueva sala
            const newRoomId = generateRoomId();

            // Filtrar restaurantes por etiquetas odiadas y ubicación (simulada)
            let filteredRestaurants = [...restaurants];

            // 1. Filtro de ubicación (si enviaron ubicación)
            if (location && location.lat && location.lng && radius) {
                // Añado un fallback en caso de probar fuera de Madrid:
                // Si la ubicación inicial no encuentra nada en el ratio, simular 
                // que el usuario está en el centro de Madrid para que este prototipo funcione siempre
                let referenceLat = location.lat;
                let referenceLng = location.lng;

                // Hack para desarrollo: si estás demasiado lejos de nuestro DB de Madrid falso, 
                // forzar base en centro Madrid para que el prototipo tenga datos.
                const madridDistance = calculateDistance(location.lat, location.lng, 40.4168, -3.7038);
                if (madridDistance > 100) {
                    referenceLat = 40.4168;
                    referenceLng = -3.7038;
                    console.log(`📍 Usuario muy lejos, simulando posición en Madrid para la demo.`);
                }

                filteredRestaurants = filteredRestaurants.filter(r => {
                    if (!r.lat || !r.lng) return true; // Fallback
                    const distance = calculateDistance(referenceLat, referenceLng, r.lat, r.lng);
                    return distance <= radius;
                });

                console.log(`📍 ${filteredRestaurants.length} restaurantes encontrados en radio de ${radius}km`);
            }

            // 2. Filtro de tags
            if (dislikedTags && dislikedTags.length > 0) {
                filteredRestaurants = filteredRestaurants.filter(r => {
                    return !r.tags.some(tag => dislikedTags.includes(tag));
                });
            }

            // Fallback: si excluye todo, se meten todos de nuevo
            if (filteredRestaurants.length === 0) {
                filteredRestaurants = [...restaurants];
            }

            room = {
                creatorId: socket.id,
                groupSize: groupSize || 2,
                players: [],
                votes: {},
                swipeCounts: {},
                allFilteredRestaurants: filteredRestaurants.sort(() => Math.random() - 0.5), // Shuffle
                currentBatchIdx: 0,
                restaurants: [], // El batch actual
                previousStats: null
            };

            // Cargar el primer batch (10)
            room.restaurants = room.allFilteredRestaurants.slice(0, 10);

            rooms.set(newRoomId, room);
            socket.roomId = newRoomId;
        }

        // Agregar jugador a la sala
        socket.join(socket.roomId);
        room.players.push({
            id: socket.id,
            name: name
        });
        room.votes[socket.id] = new Set();
        room.swipeCounts[socket.id] = 0;

        console.log(`👤 ${name} se unió a sala ${socket.roomId}`);

        // Si el grupo no está completo, enviar pantalla de espera
        if (room.players.length < room.groupSize) {
            socket.emit('waiting', {
                roomId: socket.roomId,
                shareLink: `${process.env.APP_URL || 'http://localhost:3000'}?room=${socket.roomId}`,
                currentPlayers: room.players.length,
                totalPlayers: room.groupSize
            });

            io.to(socket.roomId).emit('room:update', {
                currentPlayers: room.players.length,
                totalPlayers: room.groupSize
            });
        }

        // Si The group is complete, iniciar juego
        if (room.players.length === room.groupSize) {
            // Notificar a ambos jugadores
            io.to(socket.roomId).emit('room:ready', {
                players: room.players.map(p => p.name),
                restaurants: room.restaurants
            });

            console.log(`🎮 Sala ${socket.roomId} iniciada con ${room.players.length} jugadores`);
        }
    });

    // Función auxiliar para registrar swipe y comprobar fin de ronda
    function handleSwipeUpdate(room) {
        room.swipeCounts[socket.id]++;

        // Si todos han terminado el batch actual
        const allFinished = room.players.every(p => room.swipeCounts[p.id] >= room.restaurants.length);

        if (allFinished && room.players.length === room.groupSize) {
            // Calcular estadísticas
            const stats = room.restaurants.map(rest => {
                let votesForThis = 0;
                room.players.forEach(p => {
                    if (room.votes[p.id].has(rest.id)) {
                        votesForThis++;
                    }
                });
                return {
                    restaurant: rest,
                    votes: votesForThis,
                    total: room.groupSize
                };
            });

            // Ordenar por votos de mayor a menor
            stats.sort((a, b) => b.votes - a.votes);

            room.previousStats = stats;

            io.to(socket.roomId).emit('game:finished', {
                stats: stats,
                creatorId: room.creatorId
            });
            console.log(`📊 Ronda terminada en sala ${socket.roomId}`);
        }
    }

    // Swipe right (like)
    socket.on('swipe:right', (data) => {
        const { restaurantId } = data;
        const room = rooms.get(socket.roomId);

        if (!room) return;

        // Agregar voto
        room.votes[socket.id].add(restaurantId);

        console.log(`👍 Usuario ${socket.id} dio like a restaurante ${restaurantId}`);

        handleSwipeUpdate(room);
    });

    // Swipe left (dislike)
    socket.on('swipe:left', (data) => {
        const room = rooms.get(socket.roomId);
        if (!room) return;
        // Solo registrar el swipe count
        handleSwipeUpdate(room);
        console.log(`👎 Usuario ${socket.id} dio dislike a restaurante ${data.restaurantId}`);
    });

    // Flujo finalización - Votar top 5
    socket.on('game:final_vote', () => {
        const room = rooms.get(socket.roomId);
        if (!room || !room.previousStats) return;

        // Coger los 5 mejores (que tengan al menos 1 voto)
        const top5 = room.previousStats
            .filter(s => s.votes > 0)
            .slice(0, 5)
            .map(s => s.restaurant);

        if (top5.length === 0) {
            // Si nadie votó por nada
            socket.emit('error', { message: 'Nadie votó a favor de nada. Mejor buscad más opciones.' });
            return;
        }

        // Reiniciar variables para la nueva ronda
        room.restaurants = top5;
        room.players.forEach(p => {
            room.votes[p.id] = new Set();
            room.swipeCounts[p.id] = 0;
        });

        io.to(socket.roomId).emit('game:reset', {
            restaurants: room.restaurants
        });
        console.log(`🏆 Votación final (Top ${top5.length}) iniciada en sala ${socket.roomId}`);
    });

    // Flujo finalización - Más opciones
    socket.on('game:more_options', () => {
        const room = rooms.get(socket.roomId);
        if (!room) return;

        // Avanzar el batch
        room.currentBatchIdx += 10;
        let nextBatch = room.allFilteredRestaurants.slice(room.currentBatchIdx, room.currentBatchIdx + 10);

        if (nextBatch.length === 0) {
            // Reciclar si se acaban
            room.currentBatchIdx = 0;
            room.allFilteredRestaurants = room.allFilteredRestaurants.sort(() => Math.random() - 0.5);
            nextBatch = room.allFilteredRestaurants.slice(0, 10);
        }

        room.restaurants = nextBatch;
        room.players.forEach(p => {
            room.votes[p.id] = new Set();
            room.swipeCounts[p.id] = 0;
        });

        io.to(socket.roomId).emit('game:reset', {
            restaurants: room.restaurants
        });
        console.log(`🔄 Más opciones cargadas en sala ${socket.roomId}`);
    });

    // Reiniciar total
    socket.on('reset', () => {
        const room = rooms.get(socket.roomId);
        if (room) {
            room.currentBatchIdx = 0;
            room.allFilteredRestaurants = room.allFilteredRestaurants.sort(() => Math.random() - 0.5);
            room.restaurants = room.allFilteredRestaurants.slice(0, 10);

            room.players.forEach(p => {
                room.votes[p.id] = new Set();
                room.swipeCounts[p.id] = 0;
            });

            io.to(socket.roomId).emit('game:reset', {
                restaurants: room.restaurants
            });
            console.log(`🔄 Sala ${socket.roomId} totalmente reiniciada`);
        }
    });

    // Creador selecciona ganador
    socket.on('game:select_winner', (data) => {
        const room = rooms.get(socket.roomId);
        if (!room) return;

        // Verificar que sea el creador
        if (socket.id !== room.creatorId) return;

        const { restaurantId } = data;
        let matchedRestaurant = null;

        if (room.previousStats) {
            const stat = room.previousStats.find(s => s.restaurant.id === restaurantId);
            if (stat) matchedRestaurant = stat.restaurant;
        }

        if (matchedRestaurant) {
            io.to(socket.roomId).emit('game:winner', {
                restaurant: matchedRestaurant
            });
            console.log(`🎊 Ganador seleccionado en sala ${socket.roomId}: ${matchedRestaurant.name}`);
        }
    });

    // Desconexión
    socket.on('disconnect', () => {
        console.log(`❌ Desconexión: ${socket.id}`);

        if (socket.roomId) {
            const room = rooms.get(socket.roomId);

            if (room) {
                room.players = room.players.filter(p => p.id !== socket.id);
                delete room.votes[socket.id];

                // Notificar al otro jugador
                io.to(socket.roomId).emit('player:disconnected');

                // Si no quedan jugadores, eliminar sala
                if (room.players.length === 0) {
                    rooms.delete(socket.roomId);
                    console.log(`🗑️ Sala ${socket.roomId} eliminada`);
                }
            }
        }
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║              🍽️  WHAT-EAT SERVER  🍽️                     ║
║                                                           ║
║         Servidor corriendo en puerto ${PORT}                ║
║                                                           ║
║   Ayudando a parejas a decidir dónde comer...            ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
});
