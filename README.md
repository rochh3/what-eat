# 🍽️ what-eat

**Decide juntos, come mejor**

Una aplicación de toma de decisiones en tiempo real para exactamente dos usuarios. Utiliza mecánica de "swipe" inspirada en apps de citas para encontrar el restaurante perfecto.

---

## ✨ Características

- 🎯 **Exactamente 2 usuarios** - Diseñado para parejas o amigos
- 🔄 **Swipe en tiempo real** - Like o Dislike con gestos táctiles
- 🎉 **Match instantáneo** - Cuando ambos coinciden, ¡boom!
- 🎨 **Diseño minimalista** - Inspirado en Tesla/SpaceX
- 📱 **Mobile-first** - Optimizado para móviles
- ⚡ **WebSockets** - Sincronización instantánea

---

## 🚀 Instalación

```bash
# Clonar repositorio
git clone https://github.com/tu-usuario/what-eat.git
cd what-eat

# Instalar dependencias
npm install

# Iniciar servidor
npm start
```

El servidor estará corriendo en `http://localhost:3000`

---

## 🎮 Cómo Usar

### **1. Usuario 1 entra**
- Escribe tu nombre
- Click en "Comenzar"
- Recibes un enlace para compartir

### **2. Usuario 2 se une**
- Abre el enlace compartido
- Escribe tu nombre
- ¡El juego comienza para ambos!

### **3. Swipe**
- Desliza derecha (💚) = Me gusta
- Desliza izquierda (❌) = No me gusta
- O usa los botones

### **4. Match**
- Cuando ambos dan "like" al mismo restaurante
- ¡Pantalla de victoria con los detalles!

---

## 🛠️ Stack Tecnológico

**Backend:**
- Node.js + Express
- Socket.IO (WebSockets)
- Estado en memoria

**Frontend:**
- HTML5 + CSS3
- JavaScript Vanilla
- Hammer.js (gestos táctiles)

**Diseño:**
- Minimalista estilo Tesla/SpaceX
- Tipografía Inter
- Animaciones suaves
- Mobile-first

---

## 📡 Eventos WebSocket

### Cliente → Servidor:
- `user:join` - Usuario se une con nombre
- `swipe:right` - Like a restaurante
- `swipe:left` - Dislike a restaurante
- `reset` - Reiniciar sesión

### Servidor → Cliente:
- `waiting` - Esperando segundo usuario + link
- `room:ready` - Ambos usuarios listos + datos
- `match:found` - ¡Match! + detalles restaurante
- `game:reset` - Juego reiniciado
- `player:disconnected` - Usuario desconectado

---

## 🎯 Lógica de Match

El servidor mantiene un Set de "likes" por cada usuario:

```javascript
S₁ = {1, 3, 5, 7}  // Likes usuario 1
S₂ = {2, 3, 6, 7}  // Likes usuario 2

S₁ ∩ S₂ = {3, 7}   // Intersección
```

En cuanto `S₁ ∩ S₂ ≠ ∅`, se emite `match:found` con el primer elemento.

---

## 📂 Estructura del Proyecto

```
what-eat/
├── server.js              # Servidor Node.js + Socket.IO
├── package.json           # Dependencias
├── .gitignore            # Git ignore
└── public/
    ├── index.html        # HTML principal
    ├── css/
    │   └── styles.css    # Estilos minimalistas
    └── js/
        └── app.js        # Lógica cliente + swipe
```

---

## 🎨 Paleta de Colores

```css
--color-bg: #000000           /* Fondo negro */
--color-surface: #111111      /* Superficies */
--color-border: #222222       /* Bordes */
--color-text: #FFFFFF         /* Texto principal */
--color-text-secondary: #999  /* Texto secundario */
--color-primary: #FFFFFF      /* Primario */
--color-accent: #FF4444       /* Rojo (dislike) */
--color-success: #00FF88      /* Verde (like) */
```

---

## 🌐 Desplegar en Producción

### Railway:

1. Sube a GitHub
2. Conecta con Railway
3. Deploy automático
4. Genera dominio

### Render:

1. Conecta repositorio
2. Build: `npm install`
3. Start: `npm start`
4. Deploy

**Importante:** Asegúrate que `server.js` use:
```javascript
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
```

---

## 🔧 Personalización

### Agregar restaurantes:

Edita `server.js`, sección `restaurants`:

```javascript
{
    id: 11,
    name: "Tu Restaurante",
    image: "URL_de_imagen",
    rating: 4.5,
    tags: ["#Tag1", "#Tag2"],
    priceRange: "$$",
    description: "Descripción"
}
```

### Cambiar colores:

Edita `public/css/styles.css`, sección `:root`:

```css
:root {
    --color-primary: #TU_COLOR;
    --color-accent: #TU_COLOR;
    /* etc... */
}
```

---

## 📱 Screenshots

*Pantalla de entrada:* Minimalista, solo nombre y botón

*Pantalla de espera:* Animación de pulso + enlace para compartir

*Juego:* Cartas swipe con imágenes reales

*Match:* Celebración + detalles del restaurante

---

## 🐛 Troubleshooting

### "No se conecta el otro usuario"
- Verifica que ambos estén en la misma URL
- Comprueba que Socket.IO esté funcionando
- Revisa la consola del navegador (F12)

### "Las cartas no responden al swipe"
- Verifica que Hammer.js se cargó correctamente
- Comprueba en móvil (los gestos funcionan mejor)
- Usa los botones como alternativa

### "Error al compartir enlace"
- Copia manualmente desde el input
- Verifica que `APP_URL` esté configurada en producción

---

## 🎯 Roadmap

- [ ] Persistencia en base de datos (MongoDB)
- [ ] Filtros (precio, tipo de comida, distancia)
- [ ] Integración con Google Maps
- [ ] Chat entre usuarios
- [ ] Historial de matches
- [ ] Múltiples salas simultáneas
- [ ] PWA (instalar como app)

---

## 📝 Licencia

MIT License - Úsalo libremente

---

## 👨‍💻 Autor

Creado con ❤️ para ayudar a parejas indecisas

---

## 🙏 Créditos

- **Diseño:** Inspirado en Tesla/SpaceX
- **Imágenes:** Unsplash
- **Gestos:** Hammer.js
- **WebSockets:** Socket.IO

---

**¿Te gusta? ⭐ Dale star en GitHub**

**¿Tienes sugerencias? 💬 Abre un issue**

---

Made with 🍕 and ☕
