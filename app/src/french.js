// The host determines the language of this session and its child windows.
// User-entered names, file contents, element IDs and commands stay untouched.
export const fr = new URLSearchParams(location.search).get('lang') !== 'en'
const words = {
  'This map is not here.': 'Cette carte est introuvable.',
  'Out of range': 'La cible est hors de portée.',
  'Another room': 'Choisissez une case dans la même salle.',
  Tools: 'Outils',
  'Connect OpenRouter': 'Connecter OpenRouter',
  'Waiting for OpenRouter': 'En attente d’OpenRouter',
  'Edit the party': 'Modifier le groupe',
  Map: 'Carte',
  'Your party': 'Votre groupe',
  Done: 'Terminé',
  'At the table': 'À la table',
  'In reserve': 'En réserve',
  'Create a hero': 'Créer un héros',
  'New hero': 'Nouveau héros',
  Hero: 'Héros',
  Profile: 'Profil',
  Portrait: 'Portrait',
  'Your picture': 'Votre image',
  'Choose a portrait': 'Choisir un portrait',
  Portraits: 'Portraits',
  Back: 'Retour',
  'Describe the portrait': 'Décrire le portrait',
  'Paint it': 'Peindre',
  Painting: 'Peinture en cours',
  'Key missing': 'Clé absente',
  Cancel: 'Annuler',
  'Create the map': 'Créer la carte',
  'New map': 'Nouvelle carte',
  'Map ready': 'Carte prête',
  Starting: 'Préparation',
  'The map stopped.': 'La carte s’est arrêtée.',
  'Start Orrery with its local server to turn this file into a map.':
    'Démarrez Orrery avec son serveur local pour transformer ce fichier en carte.',
  'A map is already being made.': 'Une carte est déjà en préparation.',
  'The server has stopped.': 'Le serveur est arrêté.',
  'The server refused.': 'Le serveur a refusé.',
  'This computer cannot make maps yet. Run: npm run setup':
    'Cet ordinateur ne peut pas encore créer de cartes. Lancez : npm run setup',
  'This is not a Universal VTT file with its picture inside.':
    'Ce fichier n’est pas une carte Universal VTT avec son image.',
  'Reading the walls, rooms and objects': 'Lecture des murs, des pièces et des objets',
  'Looking closer at each room': 'Examen de chaque pièce',
  'Writing the art direction': 'Direction artistique',
  'Building the 3D model': 'Construction du modèle 3D',
  'Rendering the view at 0 degrees': 'Rendu de la vue à 0 degré',
  'Rendering the view at 15 degrees': 'Rendu de la vue à 15 degrés',
  'Measuring heights and light at 0 degrees': 'Mesure des hauteurs à 0 degré',
  'Measuring heights and light at 15 degrees': 'Mesure des hauteurs à 15 degrés',
  'Painting the view at 0 degrees': 'Peinture de la vue à 0 degré',
  'Painting the view at 15 degrees': 'Peinture de la vue à 15 degrés',
  'Preparing walls, doors and fog': 'Préparation des murs, des portes et du brouillard',
  Reading: 'Lecture',
  '3D model': 'Maquette 3D',
  'The painting': 'Peinture',
  Finishing: 'Finition',
  Stopped: 'Arrêtée',
  Waiting: 'En attente',
  Elapsed: 'Écoulé',
  'Time left, about': 'Reste environ',
  place: 'place',
  room: 'pièce',
  rooms: 'pièces',
  object: 'objet',
  objects: 'objets',
  'Your file': 'Votre fichier',
  'room by room': 'pièce par pièce',
  'view 1 of 2': 'vue 1 sur 2',
  'view 2 of 2': 'vue 2 sur 2',
  'Open the map': 'Ouvrir la carte',
  'No map is counted.': 'Aucune carte n’est décomptée.',
  'Waiting for a machine': 'En attente d’une machine',
  'Putting the walls back in place at 0 degrees': 'Remise en place des murs à 0 degré',
  'Putting the walls back in place at 15 degrees': 'Remise en place des murs à 15 degrés',
  'The file did not arrive.': 'Le fichier n’est pas arrivé.',
  'Writing the map file': 'Écriture de la carte',
  Name: 'Nom',
  'Kind and class': 'Espèce et classe',
  Player: 'Joueur',
  Health: 'Points de vie',
  Maximum: 'Maximum',
  Armour: 'Armure',
  Notes: 'Notes',
  'Place at the table': 'Place à la table',
  'Delete this hero': 'Supprimer ce héros',
  'Delete for good': 'Confirmer la suppression',
  'This browser has no room left to keep the party.': 'Ce navigateur n’a plus de place pour garder le groupe.',
  'This picture cannot be read.': 'Cette image est illisible.',
  Toolbox: 'Outils du MJ',
  Table: 'Table',
  'Table controls': 'Diffusion et joueurs',
  Projector: 'Diffusion',
  Players: 'Joueurs',
  'Map controls': 'Commandes de la carte',
  'Close drawer': 'Fermer le panneau',
  'Back to tools': 'Revenir aux outils',
  'Field guide': 'Bibliothèque',
  'Player book': 'Livre du joueur',
  Maps: 'Cartes',
  Areas: 'Lieux',
  'Map library': 'Mes cartes',
  '＋ Import pack': '＋ Importer',
  'Close ribbon': 'Fermer le ruban',
  'Find party': 'Retrouver le groupe',
  'Fit map': 'Voir toute la carte',
  'Around the party': 'Voir autour du groupe',
  'Wide view': 'Voir plus large',
  'Import pack': 'Importer',
  'Zoom out': 'Réduire',
  'Zoom in': 'Agrandir',
  Pan: 'Défilement',
  'Trackpad zoom': 'Zoom au pavé tactile',
  'Trackpad pan': 'Défilement au pavé tactile',
  'Switch trackpad to zoom': 'Activer le zoom au pavé tactile',
  'Switch trackpad to pan': 'Activer le défilement au pavé tactile',
  Labyrinth: 'Labyrinthe',
  'Labyrinth of the Nine Halls': 'Labyrinthe des neuf salles',
  'Ivory Brood': 'La couvée d’ivoire',
  'Scarlet Court': 'La cour écarlate',
  'Wyrm’s Orrery': 'La salle des astres',
  'Sunken Crown': 'La couronne engloutie',
  'Lantern Garden': 'Le jardin des lanternes',
  'Cinder Engine': 'La forge des cendres',
  'Saints’ Rest': 'Le repos des saints',
  'Saints’ Rest · Great Yard': 'Le grand cimetière',
  'South gate': 'Porte sud',
  'Angel court': 'Cour de l’ange',
  'Ruined chapel': 'Chapelle en ruine',
  'Sunken tomb': 'Tombe engloutie',
  'Twin bridges': 'Ponts jumeaux',
  'Red oak': 'Chêne rouge',
  Bellwater: 'Belle-Eau',
  'Bellwater Quay': 'Quai de Belle-Eau',
  'West gate': 'Porte ouest',
  Market: 'Marché',
  'North bridge': 'Pont nord',
  'South bridge': 'Pont sud',
  'East quay': 'Quai est',
  'Angel Court': 'Cour de l’ange',
  'Saints’ Rest · Angel Court': 'La cour de l’ange',
  Entrance: 'Entrée',
  'The angel': 'La statue',
  'West crypt': 'Crypte ouest',
  'East crypt': 'Crypte est',
  Party: 'Groupe',
  'Monsters & objects': 'Créatures et objets',
  'Edit animations': 'Modifier les animations',
  Weather: 'Météo',
  Doors: 'Portes',
  Grid: 'Grille',
  'Camera angle': 'Inclinaison',
  Sound: 'Son',
  'Mute sound': 'Couper le son',
  'Enable sound': 'Activer le son',
  Encounters: 'Créatures et objets',
  Monsters: 'Créatures',
  Objects: 'Objets',
  'On this map': 'Sur cette carte',
  'Undo removal': 'Rétablir la pièce',
  Hidden: 'Caché',
  Revealed: 'Visible',
  'Ash Warden': 'Gardien des cendres',
  'Ice drake': 'Dragon de glace',
  'Dire wolf': 'Loup géant',
  'Veil spirit': 'Esprit du voile',
  'Bone king': 'Roi des os',
  'Treasure chest': 'Coffre',
  Bloodstone: 'Héliotrope',
  'Bone pile': 'Ossements',
  Move: 'Déplacer',
  'Tap a door': 'Touchez une porte',
  'Place hidden': 'Placement caché',
  'Change piece': 'Changer de pièce',
  'Lose one hit point': 'Retirer un point de vie',
  'Restore one hit point': 'Ajouter un point de vie',
  Close: 'Fermer',
  Open: 'Ouvrir',
  Hide: 'Masquer',
  Reveal: 'Révéler',
  'Remove piece': 'Retirer la pièce',
  'Exit mode': 'Terminer',
  'Set frame': 'Cadrer',
  'Centre on party': 'Centrer sur le groupe',
  Preview: 'Aperçu',
  Queue: 'Préparer',
  Send: 'Diffuser',
  Frozen: 'Image figée',
  Live: 'En direct',
  'Local preview': 'Aperçu local',
  Reset: 'Annuler',
  'Queue frame': 'Préparer la reprise',
  'Send to table': 'Diffuser à la table',
  Manual: 'Placement libre',
  'Fog on': 'Avec brouillard',
  'Fog off': 'Sans brouillard',
  'Spectator preview': 'Aperçu de la diffusion',
  'Auto zoom': 'Zoom auto',
  Camera: 'Caméra',
  'Follow hero': 'Suivre le pion',
  'Fixed frame': 'Cadre fixe',
  'Choose on map': 'Cadrer sur la carte',
  'My view': 'Ma vue',
  'Show window': 'Voir l’écran',
  'Open spectator': 'Écran public',
  Resume: 'Reprendre',
  Freeze: 'Figer',
  'View only': 'Affichage seul',
  'Play a character': 'Contrôler un personnage',
  'Party fog': 'Brouillard de guerre',
  'Table grid': 'Grille publique',
  Flame: 'Flamme',
  Arc: 'Éclair',
  Ice: 'Glace',
  Stars: 'Étoiles',
  'Animation label': 'Nom de l’animation',
  Squares: 'Cases',
  Defaults: 'Réinitialiser',
  Save: 'Enregistrer',
  'Choose a name and reach for each animation on this table. Changes last until reload.':
    'Nommez chaque animation et indiquez sa portée. Ces réglages durent jusqu’au rechargement de la page.',
  'Choose 1–16 squares. Walls, pillars and room boundaries still limit the area. Effects leave HP unchanged.':
    'La portée va de 1 à 16 cases dans la même salle. Les murs et les piliers bloquent l’effet. Les points de vie restent inchangés.',
  'Open a player window': 'Fenêtres des joueurs',
  'Choose a portrait to open that hero’s map. Each player can look around or play just their own character.':
    'Touchez un portrait pour ouvrir la carte de ce joueur. Il peut explorer le décor et déplacer son propre pion.',
  'Window open': 'Déjà ouverte',
  'Open window': 'Ouvrir la fenêtre',
  'Can play': 'Peut jouer',
  'Look only': 'Observation',
  'These windows run on this computer. They follow the map you send and keep independent cameras. Freeze holds only the spectator view.':
    'Les fenêtres s’ouvrent sur cet ordinateur. Chaque joueur cadre la carte à sa guise. Seul l’écran public se fige quand vous touchez Figer.',
  'Manual placement on open terrain.': 'Les joueurs peuvent placer leur pion sur une case libre.',
  'In Play, tap an explored square to walk. Tap a nearby gate or use the door button. The party shares discoveries.':
    'En mode Jouer, chacun peut rejoindre une case déjà explorée et ouvrir une porte à proximité. Le groupe partage ce qu’il découvre.',
  'Full screen': 'Plein écran',
  'Exit full screen': 'Quitter le plein écran',
  Look: 'Observer',
  Play: 'Jouer',
  Following: 'Suivi actif',
  'Find hero': 'Recentrer',
  'DM paused': 'En pause',
  'Open door': 'Ouvrir la porte',
  'Close door': 'Fermer la porte',
  'Swinging…': 'En mouvement…',
  'Control mode': 'Mode de déplacement',
  'The DM has paused your controls.': 'Le maître de jeu a suspendu vos déplacements.',
  'Tap a square to place your hero.': 'Touchez une case pour y placer votre pion.',
  'Tap a square to walk or a nearby door to use it.':
    'Touchez une case pour vous y rendre ou une porte proche pour la faire pivoter.',
  'Look around freely. Your hero stays put.': 'Explorez la carte. Votre pion reste sur place.',
  'Nine Halls · Party visibility': 'Labyrinthe des neuf salles · Vue du groupe',
  'Move closer to the doorway.': 'Rapprochez-vous de la porte.',
  'Clear the doorway first.': 'Libérez le passage.',
  'Opening door': 'La porte s’ouvre.',
  'Closing door': 'La porte se ferme.',
  'That square is occupied.': 'Cette case est occupée.',
  'Choose another square.': 'Choisissez une autre case.',
  'Wait for this move to finish.': 'Attendez la fin du déplacement.',
  'Wait for the door to finish swinging.': 'Attendez que la porte s’arrête.',
  'Choose an explored square.': 'Choisissez une case déjà explorée.',
  'No clear route to that square.': 'Le chemin vers cette case est bloqué.',
  'Dice tray': 'Plateau de dés',
  'ORRERY　 /　 PRIVATE': 'ORRERY　 /　 LANCER PRIVÉ',
  'Close dice tray': 'Fermer le plateau',
  'Choose a die': 'Choisissez un dé',
  Dice: 'Nombre de dés',
  Modifier: 'Modificateur',
  'Recent rolls': 'Derniers lancers',
  Clear: 'Effacer',
  'Only visible in this window. Rolls leave the map unchanged.':
    'Vous seul voyez ces résultats. Le lancer ne modifie aucun pion.',
  'Ready to roll': 'À vous de lancer',
  Roll: 'Lancer',
  '1–100 dice · modifier ±999': '1 à 100 dés · modificateur ±999',
  'Roll the dice': 'Lancer les dés',
  'Tap the die to roll': 'Touchez le plateau pour lancer les dés',
  'Tens and units': 'Dizaines et unités · 00 et 0 valent 100',
  'Invalid .orrery file': 'Ce fichier .orrery est invalide.',
  'Expected a 16:9 image': 'L’image doit être au format 16:9.',
  'Choose a smaller pack': 'Choisissez un package plus léger.',
  'Choose an .orrery map file': 'Choisissez une carte au format .orrery.',
  'Unsupported map format': 'Ce format de carte est incompatible.',
  'Pack image failed its checksum': 'L’empreinte de l’image ne correspond pas au package.',
  'Unreadable map image': 'Impossible de lire l’image.',
  'Map ID in use · increase its revision': 'Cette version existe déjà. Augmentez le numéro de révision.',
  'Could not load this map': 'Impossible de charger cette carte.',
  'Sent to table': 'La diffusion est à jour.',
  'Frame queued · Resume when ready': 'Le nouveau cadre sera visible à la reprise.',
  'Frame set · Open the public window in Table': 'Cadre prêt. Ouvrez l’écran public dans Table.',
  'Allow a new window to project the table': 'Autorisez les fenêtres pour afficher la carte.',
  'Allow a new window for the player.': 'Autorisez les fenêtres pour ouvrir la vue du joueur.',
  'Wait for the move to finish': 'Attendez la fin du déplacement.',
  'Enter a name and 1–16 squares for each animation.': 'Indiquez un nom et une portée de 1 à 16 cases.',
  'Animations saved for this session': 'Animations enregistrées pour cette séance.',
  'Default animations restored': 'Animations d’origine rétablies.',
  'Trackpad · Zoom': 'Zoom au pavé tactile',
  'Trackpad · Pan': 'Défilement au pavé tactile',
  'Clear the square first': 'Libérez d’abord la case.',
  'Sound on': 'Son activé',
  'Sound off': 'Son coupé',
  'Projector frozen': 'L’image publique est figée.',
  'Projector live': 'La diffusion reprend.',
  'Choose a square on the board': 'Choisissez une case sur la carte.',
  'Choose a clear square': 'Choisissez une case libre.',
  'Square occupied': 'Cette case est occupée.',
  'Wait for the door': 'Attendez que la porte s’arrête.',
  'No clear path · check the doors': 'Le chemin est bloqué. Vérifiez les portes.',
  'Move the miniature clear of the swing': 'Un pion empêche la porte de pivoter.',
  'Tap a gold hinge or a gate leaf': 'Touchez la charnière dorée ou le battant.',
  'Choose a target on the floor': 'Choisissez une case au sol.',
  'Choose a target in this hall': 'Choisissez une case dans cette salle.',
  'A wall or threshold blocks the spell': 'Un mur ou un seuil bloque l’effet.',
  'A pillar blocks the spell': 'Un pilier bloque l’effet.',
  'Drop one .orrery file': 'Déposez un seul fichier .orrery.',
  'Drop the map here': 'Déposez la carte ici',
  'The map opens in your private view.': 'La carte s’ouvrira dans votre vue privée.',
}
export function t(s) {
  if (!fr || !s) return s
  if (Object.hasOwn(words, s)) return words[s]
  let m
  if ((m = s.match(/^(Following |Fixed · |Imported · )(.+)$/)))
    return { 'Following ': 'Suivi de ', 'Fixed · ': 'Fixe · ', 'Imported · ': 'Carte importée · ' }[m[1]] + m[2]
  if (
    (m = s.match(
      /^(Labyrinth|Saints’ Rest|Bellwater|Angel Court|Le Puits de lune|La Cloche engloutie|.+) · (Manual|Fog on|Fog off|Manual placement)$/,
    ))
  )
    return t(m[1]) + ' · ' + (m[2] === 'Manual placement' ? 'Placement libre' : t(m[2]))
  if ((m = s.match(/^(\d+) (squares|HP|areas)$/)))
    return m[1] + ' ' + { squares: 'cases', HP: 'PV', areas: 'lieux' }[m[2]]
  if ((m = s.match(/^(\d+ \/ \d+) open$/))) return m[1] + ' ouvertes'
  if ((m = s.match(/^Gate (\d+) (opened|closed)$/)))
    return 'Porte ' + m[1] + (m[2] === 'opened' ? ' ouverte' : ' fermée')
  if ((m = s.match(/^Out of range · (\d+) squares$/))) return 'Hors de portée · ' + m[1] + ' cases'
  if ((m = s.match(/^On map · (\d+)$/))) return 'Sur la carte · ' + m[1]
  if ((m = s.match(/^(\d+ HP|Open|Closed) · (Revealed|Hidden)$/)))
    return (m[1] === 'Closed' ? 'Fermé' : m[1] === 'Open' ? 'Ouvert' : t(m[1])) + ' · ' + t(m[2])
  if ((m = s.match(/^(Find|Move|Open|Reveal|Hide) (.+)$/)))
    return (
      { Find: 'Recentrer sur', Move: 'Déplacer', Open: 'Ouvrir', Reveal: 'Révéler', Hide: 'Masquer' }[m[1]] +
      ' ' +
      t(m[2])
    )
  if ((m = s.match(/^(.+) (\d+)$/)) && Object.hasOwn(words, m[1])) return t(m[1]) + ' ' + m[2]
  if ((m = s.match(/^Choose Play to control (.+)\.$/))) return 'Touchez Jouer pour déplacer ' + m[1] + '.'
  if ((m = s.match(/^Allow (.+) to play$/))) return 'Autoriser ' + m[1] + ' à jouer'
  if ((m = s.match(/^(.+) (revealed|hidden)$/)))
    return t(m[1]) + (m[2] === 'hidden' ? ' apparaît sur la console seulement.' : ' est visible sur la carte.')
  if ((m = s.match(/^(Increase|Decrease) (Dice|Modifier)$/)))
    return (
      (m[1] === 'Increase' ? 'Augmenter' : 'Réduire') + (m[2] === 'Dice' ? ' le nombre de dés' : ' le modificateur')
    )
  if ((m = s.match(/^(.+) · (\d+) squares$/))) return m[1] + ' · ' + t(m[2] + ' squares')
  if ((m = s.match(/^(.+)’s map\./)))
    return 'Carte de ' + m[1] + '. Glissez pour explorer et pincez pour changer le zoom.'
  return s
}
// Apply once to newly built controls. Never translate the HTML itself.
export function localise(...roots) {
  if (!fr) return
  for (const root of roots) {
    if (!root) continue
    const walker = root.ownerDocument.createTreeWalker(root, 5)
    for (let n = root; n; n = walker.nextNode()) {
      if (n.nodeType === 3) {
        const val = n.data.trim()
        if (
          !val ||
          n.parentElement.closest(
            '.tile.spell span,#commands .spell strong,[data-do^="area"][data-custom],.atlasTile[data-custom],.ribbonTitle h2[data-custom]',
          )
        )
          continue
        const out = t(val)
        if (out !== val) n.data = n.data.replace(val, () => out)
      } else if (n.nodeType === 1) {
        for (const k of ['aria-label', 'title', 'data-tip'])
          if (n.hasAttribute(k)) n.setAttribute(k, t(n.getAttribute(k)))
      }
    }
  }
}
