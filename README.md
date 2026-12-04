# Sondages en direct

Outil de sondages en temps réel pour un salon de conférences : un animateur ouvre un sondage dans une salle, les participants présents votent et tout le monde voit les résultats évoluer sans rechargement.

**Dépôt Git :** https://github.com/madoxSio/wtr-sondage-app

## Lancement

Seul Docker est nécessaire.

```bash
docker compose up --build -d
```

| Service | URL |
|---|---|
| Page participant | http://localhost:3000 |
| Page animateur | http://localhost:3000/animateur.html |
| Serveur socket.io | http://localhost:4000 |

Pour arrêter : `docker compose down`.

### Token de test de l'animateur

```
animateur-secret
```

Le serveur lit le token dans la variable d'environnement `ADMIN_TOKEN`. `docker-compose.yml` lui donne `animateur-secret` par défaut. Pour en changer, copiez `.env.example` vers `.env` et modifiez la valeur.

### Lancement sans Docker, pour le développement

```bash
cp .env.example .env
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```

## Architecture

```
server/                 Node.js, Express 5, socket.io, TypeScript
  src/index.ts          démarrage HTTP et socket.io, création des namespaces
  src/config.ts         variables d'environnement et liste des salles
  src/types.ts          types métier et contrat des événements
  src/validation.ts     validation des données reçues des clients
  src/state.ts          état en mémoire : participants, sondages, votes
  src/broadcaster.ts    diffusions communes aux deux namespaces
  src/participantHandlers.ts   namespace "/" des participants
  src/hostHandlers.ts          namespace "/admin" de l'animateur
client/                 Vite et TypeScript, servi par nginx
  index.html, src/participant.ts     page participant
  animateur.html, src/animateur.ts   page animateur
  src/poll.ts           affichage des résultats et du compte à rebours
  src/types.ts          copie du contrat des événements du serveur
docker-compose.yml      lance le serveur et le client
```

- Le serveur est la seule source de vérité. Il valide chaque donnée reçue et conserve l'état en mémoire.
- Le temps réel passe uniquement par socket.io, avec le seul transport WebSocket. Le long polling est désactivé des deux côtés.
- Les participants et l'animateur sont séparés dans deux namespaces : `/` et `/admin`.
- Chaque salle du salon correspond à une room socket.io. Les diffusions d'une salle ne partent donc que vers ses membres.
- Le salon compte trois salles : Turing, Lovelace et Hopper.

## Événements socket.io

**Convention.** Une réponse directe est un *acknowledgement*. Le client passe une fonction de rappel en dernier argument, et le serveur l'appelle avec un objet `Result` :

```ts
type Result<T> = { ok: true; data: T } | { ok: false; error: string };
```

Les types cités ci-dessous sont définis dans `server/src/types.ts`.

### Namespace participant `/`

**Connexion.** Le client se connecte avec `auth: { pseudo: string }`. Le serveur refuse la connexion si le pseudo est absent, vide, trop long (plus de 20 caractères) ou déjà pris par un participant connecté. Le client reçoit alors l'événement `connect_error`, avec la raison dans `error.message`.

| Événement | Sens | Données envoyées | Réponse directe |
|---|---|---|---|
| `rooms:list` | serveur vers participant | `string[]` : les salles du salon, envoyées à la connexion | aucune |
| `room:join` | participant vers serveur | `room: string` | `Result<JoinResult>` : le dernier sondage de la salle avec ses résultats, et le choix déjà voté par ce pseudo |
| `room:leave` | participant vers serveur | aucune | `Result<null>` |
| `room:members` | serveur vers les membres d'une salle | `string[]` : pseudos des présents, à chaque arrivée, départ ou déconnexion | aucune |
| `poll:update` | serveur vers les membres d'une salle | `PollView` : sondage, résultats, `endsAt` | aucune |
| `vote:cast` | participant vers serveur | `{ pollId: number; choice: string }` | `Result<null>` : refus si le sondage est inconnu ou clos, si le participant est hors de la salle, si le choix est inconnu ou si le vote est déjà fait |
| `message:receive` | serveur vers un seul participant | `string` : message privé de l'animateur | aucune |

`poll:update` est envoyé à l'ouverture, à chaque vote accepté et à la clôture. Un sondage clos a `open: false` et contient les résultats finaux.

### Namespace animateur `/admin`

**Connexion.** Le client se connecte avec `auth: { token: string }`. Si le token ne correspond pas à `ADMIN_TOKEN`, le serveur refuse la connexion avec `connect_error` et le message « Token animateur invalide. ».

| Événement | Sens | Données envoyées | Réponse directe |
|---|---|---|---|
| `rooms:overview` | serveur vers animateurs | `RoomOverview[]` : par salle, les présents, le nombre de présents ayant voté et le dernier sondage avec ses résultats | aucune |
| `poll:open` | animateur vers serveur | `PollDraft` : `{ room, question, choices, durationSeconds }`, avec 2 à 4 choix et une durée nulle ou comprise entre 10 et 3600 secondes | `Result<Poll>` : refus si le sondage est invalide ou si un sondage est déjà ouvert dans la salle |
| `poll:close` | animateur vers serveur | `room: string` | `Result<Poll>` : refus si aucun sondage n'est ouvert dans la salle |
| `message:send` | animateur vers serveur | `{ room: string; pseudo: string; text: string }` | `Result<null>` : refus si le participant n'est pas présent dans la salle |

`rooms:overview` est envoyé à la connexion de l'animateur et après chaque changement de présence, de sondage ou de vote.

