# ft_transcendence - değişiklik raporu

---

## Değiştirilen Dosyalar Özeti

| # | Dosya | Değişiklik Türü |
|---|-------|-----------------|
| 1 | `backend/srcs/routes/auth.js` | Düzenleme |
| 2 | `backend/srcs/game/GameRoom.js` | Düzenleme |
| 3 | `backend/srcs/game/GameState.js` | Düzenleme |
| 4 | `backend/srcs/routes/ws.js` | Düzenleme |
| 5 | `backend/srcs/routes/friends.js` | Düzenleme |
| 6 | `backend/srcs/routes/google-auth.js` | Düzenleme |
| 7 | `backend/srcs/server.js` | Düzenleme |
| 8 | `backend/srcs/db/migrations/006_nullable_password_hash.sql` | Yeni dosya |
| 9 | `frontend/src/utils/ChatService.ts` | Düzenleme |
| 10 | `frontend/src/game/frontend-bridge.ts` | Düzenleme (büyük refactor) |
| 11 | `frontend/src/screens/GameScreen.ts` | Düzenleme |
| 12 | `frontend/src/main.ts` | Düzenleme |
| 13 | `frontend/src/utils/api.ts` | Düzenleme |
| 14 | `Makefile` | Düzenleme |

---

## Düzeltme #1 — HTTP Status Kodları (auth.js)

**Dosya:** `backend/srcs/routes/auth.js`

### Sorun
- `POST /register` endpoint'i kullanıcı zaten varken HTTP `200` döndürüyor, `{ success: false }` gövdesiyle. Frontend bu durumu başarılı yanıttan ayırt edemiyordu.
- `POST /login` endpoint'i geçersiz şifre veya kullanıcı bulunamadığında yine HTTP `200` döndürüyordu.

### Yapılan Değişiklik
- **Register:** Duplicate email/username durumunda `reply.code(409)` (Conflict) eklendi, ardından `{ success: false, error: '...' }` dönülüyor.
- **Login:** Kullanıcı bulunamazsa veya şifre yanlışsa `reply.code(401)` (Unauthorized) eklendi.
- **Login:** `bcrypt.compare(password, user.password_hash)` çağrısı `bcrypt.compare(password, user.password_hash || '')` olarak güncellendi. Google OAuth ile kayıt olan kullanıcıların `password_hash` alanı `null` olabiliyordu ve `bcrypt.compare(string, null)` çağrısı exception fırlatıyordu.

### Öncesi
```javascript
// register
if (existingEmail) {
    return { success: false, error: 'Email already registered' };
}
// login
const isValid = await bcrypt.compare(password, user.password_hash);
if (!isValid) {
    return { success: false, error: 'Invalid credentials' };
}
```

### Sonrası
```javascript
// register
if (existingEmail) {
    reply.code(409);
    return { success: false, error: 'Email already registered' };
}
// login
if (!user) {
    reply.code(401);
    return { success: false, error: 'Invalid credentials' };
}
const isValid = await bcrypt.compare(password, user.password_hash || '');
if (!isValid) {
    reply.code(401);
    return { success: false, error: 'Invalid credentials' };
}
```

### Neden
REST API standartlarına uyum. Frontend'in `response.ok` kontrolünü kullanarak hata yönetimi yapabilmesi. Google OAuth kullanıcılarının login'de crash oluşturmaması.

---

## Düzeltme #2 — Tournament Disconnect NaN Skoru (GameRoom.js + ws.js)

**Dosyalar:** `backend/srcs/game/GameRoom.js`, `backend/srcs/routes/ws.js`

### Sorun
Tournament sırasında bir oyuncu bağlantıyı kopardığında, `_notifyOpponentDisconnected` metodunda `winnerId` ve `loserId` değerleri `NaN` olabiliyordu. Bunun sebebi: player WebSocket kapandığında `removePlayer()` çağrılıyor, bu da player'ı `this.players` dizisinden siliyor, ardından `_notifyOpponentDisconnected` kalan oyuncuyu bulmaya çalışıyor ama dizi boş kalabiliyordu. Ayrıca her iki oyuncu da koptuğunda `remaining` bulunamıyor ve `remaining.id` → `undefined.id` → crash oluşuyordu.

### Yapılan Değişiklik

**GameRoom.js:**
- `_notifyOpponentDisconnected` metoduna **NaN guard** eklendi: `if (!remaining || isNaN(winnerId) || isNaN(loserId))` kontrolü ile her iki oyuncu da ayrılmış durumlarda fonksiyon güvenli şekilde `return` ediyor.

**ws.js:**
- WebSocket `close` handler'ına **tournament forfeit logic** eklendi: Eğer oyuncu bir room'daydı ama oyun henüz `isActive` değildi (yani maç başlamamıştı), tournament match'i aranıp forfeit olarak sonuçlandırılıyor. Bu, bekleme sırasında kopan oyuncunun turnuvayı bloke etmesini önlüyor.

### Öncesi (GameRoom.js)
```javascript
_notifyOpponentDisconnected(disconnectedPlayer) {
    const remaining = this.players.find(p => p !== disconnectedPlayer);
    const winnerId = remaining.id;     // ← remaining undefined olabilir → crash
    const loserId = disconnectedPlayer.id;
    // ...
}
```

### Sonrası (GameRoom.js)
```javascript
_notifyOpponentDisconnected(disconnectedPlayer) {
    const remaining = this.players.find(p => p !== disconnectedPlayer);
    const winnerId = remaining?.id;
    const loserId  = disconnectedPlayer?.id;

    if (!remaining || isNaN(winnerId) || isNaN(loserId)) {
        // Both players left — nothing to notify
        this._stopGame();
        return;
    }
    // ...
}
```

### Neden
Sunucu çökmelerini önlemek. Tournament'ın ilerleyebilmesi için disconnect durumlarının doğru işlenmesi.

---

## Düzeltme #3 — Reconnect Sırasında Oda/Kuyruk Temizliği (ws.js)

**Dosya:** `backend/srcs/routes/ws.js`

### Sorun
Bir kullanıcı hâlâ `connectedUsers` map'inde kayıtlıyken tekrar WebSocket bağlantısı açtığında (örn. sayfa yenileme, ağ kopup tekrar bağlanma), eski player nesnesi hâlâ bir game room'da veya matchmaking kuyruğunda kalıyordu. Bu durum şunlara yol açıyordu:
- Oyuncu "hayalet" olarak bir odada kalıyor, oda kapanmıyor.
- Matchmaking kuyruğunda aynı oyuncu birden fazla kez bulunuyor.

### Yapılan Değişiklik
WebSocket `connection` handler'ının başına reconnect temizlik bloğu eklendi:

```javascript
// ── Reconnect clean-up ──
const existingPlayer = connectedUsers.get(userId);
if (existingPlayer) {
    // Remove from any game room
    for (const [roomId, room] of gameRooms.entries()) {
        if (room.players.some(p => p.id === userId)) {
            room.removePlayer(existingPlayer);
            if (room.players.length === 0) gameRooms.delete(roomId);
        }
    }
    // Remove from matchmaking queue
    const qi = waitingPlayers.findIndex(p => p.id === userId);
    if (qi !== -1) waitingPlayers.splice(qi, 1);
    // Close old socket
    try { existingPlayer.ws.close(4001, 'Replaced by new connection'); } catch {}
}
```

### Neden
Kullanıcının sayfayı yenilemesi ya da ağ geçici olarak kopması durumunda, eski bağlantının bıraktığı artık verilerin temizlenmesi. Aksi halde "hayalet odalar" ve "zombie kuyruk girişleri" oluşuyordu.

---

## Düzeltme #4 — JWT'den Eksik Username Sorunu (friends.js)

**Dosya:** `backend/srcs/routes/friends.js`

### Sorun
Arkadaşlık isteği gönderildiğinde ve kabul bildiriminde `request.user.username` kullanılıyordu. Ancak JWT payload'ında yalnızca `{ id, email }` var, `username` yok. Bu da bildirim mesajlarında kullanıcı adının `undefined` olarak görünmesine neden oluyordu.

### Yapılan Değişiklik
İki yerde `request.user.username` yerine `getUserById(currentUserId).username` kullanıldı:
1. Arkadaşlık isteği gönderildiğinde karşı tarafa gönderilen bildirimde
2. Arkadaşlık isteği kabul edildiğinde gönderen tarafa gönderilen bildirimde

### Öncesi
```javascript
recipientSocket.send(JSON.stringify({
    type: 'friend_request',
    from: { id: currentUserId, username: request.user.username }
}));
```

### Sonrası
```javascript
const currentUser = getUserById(currentUserId);
recipientSocket.send(JSON.stringify({
    type: 'friend_request',
    from: { id: currentUserId, username: currentUser?.username || 'Unknown' }
}));
```

### Neden
`undefined` kullanıcı adının bildirim UI'ında gösterilmesinin önlenmesi. JWT payload'ı ile veritabanı arasındaki veri tutarsızlığının giderilmesi.

---

## Düzeltme #5 — Arkadaşlık Yön Sorunu (friends.js)

**Dosya:** `backend/srcs/routes/friends.js`

### Sorun — İki ayrı bug:

**Bug A:** Arkadaşlık isteğini kabul ederken yön kontrolü yapılmıyordu. `friends` tablosunda `(user_id, friend_id, status)` şeklinde satır tutuluyor. A, B'ye istek gönderdiğinde `(A, B, pending)` satırı oluşuyor. B kabul etmeye çalıştığında kod sadece "herhangi bir pending satır var mı" diye bakıyordu, yönü kontrol etmiyordu. Bu, A'nın kendi gönderdiği isteği kendisinin kabul edebilmesi anlamına geliyordu.

**Bug B:** A, B'ye istek göndermiş ve pending durumdayken, B de A'ya istek göndermeye çalışırsa, kod "zaten bir ilişki var" hatası veriyordu. Mantıksal olarak bu durumda otomatik kabul yapılmalıydı.

### Yapılan Değişiklik

**Accept endpoint'i:**
```javascript
// Öncesi — yön kontrolü yok
const friendship = db.prepare(
    'SELECT * FROM friends WHERE user_id = ? OR friend_id = ? ...'
).get(...);

// Sonrası — getFriendshipDetails ile yön-bazlı kontrol
const { row, status } = getFriendshipDetails(currentUserId, targetId);
if (status !== 'request_received') {
    return { success: false, error: 'No pending request from this user' };
}
```

**Send request endpoint'i — otomatik kabul:**
```javascript
// Karşı taraftan pending istek varsa otomatik kabul et
const { status } = getFriendshipDetails(currentUserId, targetId);
if (status === 'request_received') {
    db.prepare('UPDATE friends SET status = ? WHERE ...').run('accepted', ...);
    return { success: true, message: 'Friend request auto-accepted' };
}
```

### Neden
Arkadaşlık sistemi mantıksal tutarsızlıklardan arındırıldı. Kullanıcıların kendi isteklerini kabul edememesi ve karşılıklı isteklerin doğru işlenmesi sağlandı.

---

## Düzeltme #6 — Matchmaking Kuyruk Sızıntısı ve Rematch Temizliği (ws.js)

**Dosya:** `backend/srcs/routes/ws.js`

### Sorun — İki ayrı bug:

**Bug A — Kuyruk Sızıntısı:** Matchmaking sırasında `waitingPlayers` dizisinden eşleştirme yapılırken, rakibin bağlantısının hâlâ açık olup olmadığı kontrol edilmiyordu. Bağlantısı kopmuş bir oyuncu kuyruktaysa, eşleştirme yapılıyor ama oyun başlamıyordu. Ayrıca, aynı oyuncu birden fazla kez kuyruğa eklenebiliyordu.

**Bug B — Rematch Temizliği:** `pendingRematches` Map'i `"A:B"` formatında key kullanıyordu ama disconnect olduğunda sadece `"userId:*"` pattern'i temizleniyordu, `"*:userId"` pattern'i temizlenmiyordu. Bu, kopan oyuncunun karşı taraftaki rematch teklifinin havada kalmasına neden oluyordu.

### Yapılan Değişiklik

**Matchmaking:**
```javascript
// Öncesi
const opponent = waitingPlayers.shift();
// Eşleştir...

// Sonrası
let opponent = null;
while (waitingPlayers.length > 0) {
    const candidate = waitingPlayers.shift();
    if (candidate.id !== player.id &&
        candidate.ws.readyState === 1 &&
        connectedUsers.has(candidate.id)) {
        opponent = candidate;
        break;
    }
}
if (!opponent) { /* kuyruğa geri ekle */ }
```

**Rematch:**
```javascript
// Öncesi — sadece tek yönlü temizlik
for (const key of pendingRematches.keys()) {
    if (key.startsWith(`${userId}:`)) pendingRematches.delete(key);
}

// Sonrası — çift yönlü temizlik
for (const key of pendingRematches.keys()) {
    if (key.startsWith(`${userId}:`) || key.endsWith(`:${userId}`)) {
        pendingRematches.delete(key);
    }
}
```

### Neden
Matchmaking'in sağlıklı çalışması ve "hayalet eşleştirme" durumlarının önlenmesi. Rematch tekliflerinin bağlantı kopma sonrası düzgün temizlenmesi.

---

## Düzeltme #7 — Küçük Düzeltmeler Paketi

Bu düzeltme birden fazla dosyadaki küçük ama önemli sorunları kapsar.

### 7a. CORS IPv6 Desteği (server.js)

**Dosya:** `backend/srcs/server.js`

**Sorun:** CORS origin kontrolünde `localhost` ve `127.0.0.1` izin veriliyordu ama IPv6 loopback adresi `[::1]` kontrol edilmiyordu. Bazı tarayıcılar/sistemler IPv6 üzerinden bağlandığında CORS hatası alıyordu.

**Değişiklik:**
```javascript
// Öncesi
if (origin.includes('localhost') || origin.includes('127.0.0.1')) {

// Sonrası
if (origin.includes('localhost') || origin.includes('127.0.0.1') || origin.includes('[::1]')) {
```

### 7b. FormData Content-Type Sorunu (api.ts)

**Dosya:** `frontend/src/utils/api.ts`

**Sorun:** `request()` fonksiyonu her zaman `Content-Type: application/json` header'ı ekliyordu. Avatar yükleme gibi `FormData` gönderen isteklerde bu header, tarayıcının otomatik multipart boundary oluşturmasını engelliyordu ve sunucu dosyayı parse edemiyordu.

**Değişiklik:**
```javascript
// Öncesi
headers: {
    'Content-Type': 'application/json',
    ...
}

// Sonrası
const headers: Record<string, string> = {};
if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
}
```

### 7c. GameState Duplicate Field (GameState.js)

**Dosya:** `backend/srcs/game/GameState.js`

**Sorun:** `constructor` içinde `this._pendingBallVelocity` iki kez tanımlanıyordu (satır 29 ve 36). İkinci atama ilkini eziyor, gereksiz duplikasyon yaratıyordu.

**Değişiklik:** Satır 36'daki ikinci `this._pendingBallVelocity = null;` kaldırıldı.

### 7d. Makefile İzinleri

**Dosya:** `Makefile`

**Sorun:** `chmod 777 $(DIR_CERTS)` kullanılıyordu. Bu, sertifika dizinine herkesin okuma/yazma/çalıştırma erişimi vermesi demek — güvenlik açığı.

**Değişiklik:** `chmod 755` olarak güncellendi (sahip: rwx, grup/diğer: rx).

---

## Düzeltme #8 — Google OAuth password_hash Nullable (migration + google-auth.js)

**Dosyalar:** `backend/srcs/db/migrations/006_nullable_password_hash.sql` (YENİ), `backend/srcs/routes/google-auth.js`

### Sorun
Google OAuth ile kayıt olan kullanıcılar için `password_hash` alanı boş string `''` olarak kaydediliyordu. Ancak `users` tablosunda `password_hash TEXT NOT NULL` constraint'i vardı. Bu iki problem yaratıyordu:
1. `password_hash = ''` semantik olarak yanlış — şifre yok demek `null` olmalı, boş string olmamalı.
2. Parola gerektiren başka işlemlerde (ör. şifre değiştirme) `''` ile `null` ayrımı yapılamıyordu.

### Yapılan Değişiklik

**Yeni migration dosyası oluşturuldu:** `006_nullable_password_hash.sql`
- SQLite'da `ALTER TABLE` ile `NOT NULL` constraint kaldırılamadığından, tablo yeniden oluşturuldu (`CREATE TABLE users_new` → `INSERT INTO ... SELECT` → `DROP TABLE users` → `ALTER TABLE RENAME`).
- Mevcut boş string'ler `NULL`'a dönüştürüldü: `UPDATE users SET password_hash = NULL WHERE password_hash = ''`

**google-auth.js:**
```javascript
// Öncesi
const result = createUser({ email, passwordHash: '', username: ... });

// Sonrası
const result = createUser({ email, passwordHash: null, username: ... });
```

### Neden
Veritabanı şemasının semantic doğruluğu. "Şifre yok" durumunun `null` ile, "boş şifre" durumundan ayırt edilebilmesi. `bcrypt.compare(password, null)` crash'inin önlenmesi (auth.js'deki `|| ''` korumasıyla birlikte).

---

## Düzeltme #9 — Dual WebSocket Refactoru (Büyük Değişiklik)

**Dosyalar:** `frontend/src/utils/ChatService.ts`, `frontend/src/game/frontend-bridge.ts`, `frontend/src/screens/GameScreen.ts`, `frontend/src/main.ts`

### Sorun — ROOT CAUSE

Bu projedeki **en kritik mimari hata**ydı. İki ayrı WebSocket bağlantısı eş zamanlı açılıyordu:

1. **ChatService WebSocket** — Chat, arkadaşlık bildirimleri, tournament yönetimi için (`/ws?token=...`).
2. **frontend-bridge.ts WebSocket** — Online oyun sırasında açılan ikinci bir bağlantı (`/ws?token=...`).

Her ikisi de aynı URL'ye bağlanıyordu. Sunucu tarafında ise kullanıcı başına **tek bağlantı** varsayılıyordu (`connectedUsers` Map: `userId → player`). İkinci WebSocket açıldığında sunucu ilkini geçersiz kılıyordu. Bu şu zincirleme sorunlara neden oluyordu:

- **Oyun başladığında chat kopuyor:** Game WS açıldığında Chat WS'nin sunucu tarafındaki kaydı eziliyordu.
- **Oyun bittikten sonra chat tekrar bağlansa bile bildirimler kayboluyordu.**
- **GameScreen `dispatchGameStart()` içinde `ChatService.disconnect()` çağrılıyordu** — bu chat'i bilinçli olarak kapatıyordu. Oyun bittikten sonra `ChatService.connect()` ile yeniden bağlanılmaya çalışılıyordu ama bu sırada state kayıpları yaşanıyordu.

### Yapılan Değişiklik — 4 Dosya

#### ChatService.ts — Game event desteği eklendi
- `onmessage` handler'ına game event type'ları eklendi: `match_found`, `both_ready`, `game_state`, `game_over`, `opponent_disconnected`, `error` (game_error olarak).
- `sendRaw(data: object)` metodu eklendi — game bridge'in ham JSON mesajları göndermesi için.
- Tüm tournament event'leri de aynı handler'a entegre edildi.

#### frontend-bridge.ts — Kendi WebSocket'i kaldırıldı, ChatService kullanılıyor
Bu dosya en büyük değişikliği aldı:

```typescript
// ÖNCESİ — Kendi WebSocket'ini açıyordu
function initOnlineGame(playerName, token, inviteRoomId?) {
    const wsUrl = `wss://${location.host}/ws?token=${token}`;
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => { ... };
    ws.onmessage = (ev) => { ... };
    ws.onclose = () => { ... };
    // ...
}

// SONRASI — ChatService üzerinden iletişim
import { ChatService } from '../utils/ChatService.js';

function initOnlineGame(playerName, _token, inviteRoomId?) {
    // WS oluşturma yok — ChatService zaten bağlı
    ChatService.sendRaw({ type: 'pong_queue_join' });

    unsubs.push(ChatService.on('match_found', (msg) => { ... }));
    unsubs.push(ChatService.on('game_state', (msg) => { ... }));
    unsubs.push(ChatService.on('game_over', (msg) => { ... }));
    // ...

    function doCleanup() {
        for (const off of unsubs) off();
        unsubs.length = 0;
    }
}
```

Tüm event listener'lar `unsubs` dizisinde takip ediliyor ve `doCleanup()` ile temizleniyor. Bu sayede oyun bittiğinde ChatService'e kayıtlı game listener'lar kaldırılıyor ama ChatService kendisi açık kalıyor.

#### GameScreen.ts — Disconnect/reconnect kaldırıldı
```typescript
// ÖNCESİ
private dispatchGameStart() {
    ChatService.disconnect();  // ← Chat'i kapatıyordu!
    // ...
}

// unmount veya gameOver sonrası:
ChatService.connect(token);    // ← Yeniden bağlanmaya çalışıyordu

// SONRASI
private dispatchGameStart() {
    // ChatService.disconnect() KALDIRILDI — artık chat açık kalıyor
    // ...
}
// Reconnect çağrıları da kaldırıldı
```

#### main.ts — Cleanup handler güncellendi
```typescript
// ÖNCESİ
window.addEventListener('pong:game:cleanup', () => {
    ChatService.connect(token);  // ← Oyun sonrası yeniden bağlanma

// SONRASI
window.addEventListener('pong:game:cleanup', () => {
    // ChatService artık hiç kapatılmıyor, reconnect gereksiz
});
```

### Neden
Bu projenin **en büyük UX hatası**ydı. Tek bir WebSocket bağlantısı üzerinden hem chat hem oyun yönetimi, sunucu mimarisiyle uyumlu hale getirildi. Chat bildirimleri artık oyun sırasında kesilmiyor. Tournament bildirimlerinin oyun sırasında kaybolması sorunu çözüldü.

---

## Değiştirilmeyen Dosyalar ve Gerekçeleri

Analiz sırasında tespit edilen bazı sorunlar bilinçli olarak **düzeltilmedi**:

| Sorun | Neden Düzeltilmedi |
|-------|--------------------|
| Google OAuth token'ının URL query param ile gönderilmesi | Hash-router (`#/auth?token=...`) kullanılması token'ın fragment'te kaybolmasına neden olur. Mevcut yöntem (query param) HTTPS üzerinde güvenli. |
| `key.pem` izni `644` | Raporda belirtildi ancak kullanıcıya bırakıldı (tek satırlık fix). |
| `.env.example` dosyası eksik | Raporda belirtildi ancak kullanıcıya bırakıldı. |
| Tailwind CDN kullanımı | Subject'e teknik olarak uygun. Build sistemi tercihi ekibin kararı. |
| BabylonJS sürüm uyumsuzluğu (core 7.31 vs gui 7.54) | Runtime'da çalışıyor, ancak ideal olarak eşitlenmeli. |
| 2FA endpoint'lerinde HTTP status 200 ile success:false | Mevcut frontend bu pattern'e göre yazılmış, değiştirmek geniş refactor gerektirir. |

---

## Etki Analizi

### Düzeltme Sonrası İyileşen Senaryolar

1. ✅ **Online oyun sırasında chat bildirimleri artık çalışıyor**
2. ✅ **Tournament sırasında oyuncu kopması artık crash yapmıyor**
3. ✅ **Sayfa yenileme sonrası matchmaking kuyruğu temiz başlıyor**
4. ✅ **Arkadaşlık isteği bildirimlerinde isim gösteriliyor**
5. ✅ **Karşılıklı arkadaşlık istekleri otomatik kabul ediliyor**
6. ✅ **Google OAuth kullanıcıları login sırasında crash yaşamıyor**
7. ✅ **Avatar yükleme çalışıyor (FormData fix)**
8. ✅ **Matchmaking "hayalet eşleştirme" sorunu çözüldü**
9. ✅ **Rematch teklifleri disconnect sonrası temizleniyor**

### Potansiyel Risk Noktaları (Bilinmeli)

1. ⚠️ Geçici ağ kopmasında ChatService `disconnected` event'i oyunu anında bitirir (reconnect sonrası devam etmez). Bu bir UX trade-off'u.
2. ⚠️ ChatService auto-reconnect retry limiti 5 deneme ile sınırlı (`maxRetries`). Uzun süreli bağlantı kopmasında kullanıcı manuel sayfa yenilemeli.

---

## 42 Subject Uyumluluk Durumu

| Gereksinim | Durum |
|------------|-------|
| SPA + Back/Forward | ✅ |
| TypeScript frontend | ✅ |
| Docker tek komut | ✅ |
| HTTPS / WSS | ✅ |
| Password hashing | ✅ bcryptjs |
| SQL injection koruması | ✅ Prepared statements |
| Form/input validation | ✅ Fastify schemas |
| Pong (aynı klavye) | ✅ Local mode |
| Tournament sistemi | ✅ |
| Matchmaking | ✅ |
| **Modül sayısı** | **8 major eşdeğer (min 7)** ✅ |
