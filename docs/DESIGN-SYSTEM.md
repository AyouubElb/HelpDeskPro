# HelpDeskPro — Design system « Registre »

Ce document décrit l'apparence et le ton de chaque écran. Le front l'applique.

**L'idée** : le registre du support, version moderne. Un fond de cahier ligné avec sa marge rouge, les titres imprimés en police monospace, les statuts tamponnés comme sur papier, des angles nets et une seule ombre « encre » sur ce que l'on presse.

---

## 1. Couleurs

Thème clair uniquement.

| Jeton | Valeur | Usage |
|---|---|---|
| `paper` | `#F4F5F8` | Fond de page, sous les lignes du cahier |
| `card` | `#FDFDFE` | Tableaux, formulaires, panneaux, dialogues |
| `ink` | `#1A1B2E` | Texte, bordure des boutons, ombre encre |
| `pencil` | `#5C5F73` | Texte secondaire, statuts au repos |
| `line` | `#E1E3EA` | Séparateurs de lignes, bordure des cartes |
| `field` | `#8F92A6` | Bordure des champs au repos |
| `main` | `#2B4FC2`, survol `#1F3D9E`, teinte `#E8EDFB` | Le bleu du stylo bille : bouton principal, menu actif, onglet actif, trait des cartes, focus. La teinte sert au survol des lignes de tableau |
| `main-text` | `#2341A0` | Liens, petit texte dans la couleur principale, tampon « En cours » |
| `ruling` | `main` à 10 %, une ligne toutes les 24 px | Les lignes du cahier |
| `margin` | `#C63434` à 45 %, à 30 px du bord gauche | La marge rouge, à partir de 768 px |
| `green` | `#13703F` | Terminé |
| `red` | `#B42318` | À traiter maintenant, danger |

### Une couleur = un sens

| Famille | Sens | Libellés |
|---|---|---|
| Gris encre | Pas commencé, ou archivé | Ouvert (tampon en pointillés : personne n'y travaille encore), Fermé, SLA dépassé |
| Couleur principale | En route | En cours |
| Vert | Terminé | Résolu, SLA respecté |
| Rouge | À traiter maintenant | En retard |

- Un SLA dépassé est gris, pas rouge : le ticket est terminé, aucune action n'est plus possible. Le rouge signale uniquement ce qui demande d'agir.
- Une exception : dans le graphique du tableau de bord, le rouge montre aussi les tickets résolus en retard, car en gris on ne les remarquerait pas. Le tampon « Dépassé » reste gris.
- La priorité n'a pas de couleur : trois barres de signal suivies du libellé (Basse, Moyenne, Haute). Un ticket en retard reste ainsi le seul élément rouge d'une liste.

## 2. Typographie

| Rôle | Police | Taille | Graisse |
|---|---|---|---|
| Titre de page | Martian Mono | 22 px | 600 |
| Titre de panneau latéral ou de dialogue | Martian Mono | 16 px | 600 |
| En-tête de tableau, libellé de panneau | Martian Mono, capitales, +0,06 em | 10,5 px | 600 |
| Texte | Public Sans | 14 px | 400 |
| Texte de tableau | Public Sans | 13 px | 400 |
| Libellé, bouton | Public Sans | 13 px | 600 |
| Petit texte, aide, date | Public Sans | 12 px | 400 |
| Tampon | Public Sans, capitales, +0,08 em | 10 px | 700 |
| Grand nombre | Public Sans | 24 px | 700 |

Les chiffres sont à chasse fixe (`tabular-nums`) dans les tableaux et les indicateurs.

**Typographie française** : espace fine insécable (U+202F) avant `? ! : ;` et à l'intérieur des « » ; dates au format `13/10/2026`, heures au format `16:30`, dans le fuseau du navigateur.

## 3. Formes et espacements

| Règle | Valeur |
|---|---|
| Densité | Champs de 36 px, lignes de tableau d'environ 54 px, sur deux lignes de texte |
| Espacements | 4, 8, 12, 16, 24, 32 px, aucune valeur intermédiaire |
| Angles | 4 px partout, 3 px sur les tampons, 6 px sur le cahier de connexion ; rien d'arrondi ni en forme de pilule |
| Traits | 1 px pour les lignes et les cartes ; 1,5 px pour les boutons, les champs et les tampons ; double trait sous les en-têtes de tableau ; trait bleu de 1,5 px sous le titre d'une carte, d'un panneau ou d'un dialogue |
| Profondeur | Aucune ombre floue. Ombre encre décalée de 2 px sur le bouton principal (il s'enfonce au clic), de 3 à 4 px sur le panneau latéral, les dialogues et les notifications. Le cahier de connexion montre l'épaisseur de ses pages |
| Focus | Contour de 2 px dans la couleur principale, plus un halo teinté de 3 px autour des champs |
| Lignes du cahier | Seulement sur le fond de page ; cartes, tableaux et formulaires sont posés dessus, en `card` |

## 4. Mise en page

- **Menu à gauche**, 220 px : Tableau de bord, Tickets, Clients, chacun avec son icône. En bas, les initiales, le nom, le rôle (Admin ou Agent) et « Se déconnecter ». Pas de barre en haut.
- **Chaque page commence de la même façon** : le contexte en petit, le titre, l'action principale à droite. L'action principale est le seul bouton bleu de l'écran.
- **Six pages** : connexion, tableau de bord, liste des tickets, fiche d'un ticket, liste des clients, fiche d'un client. La fiche d'un ticket montre le contenu à gauche (description, puis commentaires et activité en deux onglets) et le pilotage à droite (statut, assignation, demandeur, suivi SLA). Sous 1024 px, une seule colonne : statut, assignation, description, commentaires et activité, demandeur, suivi SLA. La fiche d'un client montre ses coordonnées, puis ses tickets.
- **La création et la modification d'un ticket** s'ouvrent dans un panneau latéral au-dessus de la page ; **la création et la modification d'un client**, comme **les confirmations**, s'ouvrent dans un petit dialogue.
- **La page de connexion** est un cahier ouvert sur un fond bleu. La page de gauche montre à quoi sert l'application : la date, quatre exemples de tickets et un grand tampon « Résolu » qui se pose une fois. Elle reste plus discrète que le formulaire, à droite, et les lecteurs d'écran l'ignorent. Sous 900 px, elle devient une bande au-dessus du formulaire ; à partir de 1440 px, un stylo est posé à côté. Les boutons de démo, « Comme Admin » et « Comme Agent », sont secondaires et n'apparaissent que si la démo est activée.
- **Sur téléphone (moins de 768 px)** : le menu est une barre fixée en bas, avec trois entrées (icône et libellé). Le logo, les initiales et « Se déconnecter » (une icône) tiennent sur une ligne en haut. Aucune page ne défile sur le côté.

## 5. Composants

Icônes : Phosphor, graisse regular.

| Composant | Règle |
|---|---|
| Boutons | Principal (bleu, ombre encre), secondaire (contour encre), danger (contour rouge ; fond rouge seulement pour le clic final d'une confirmation). Un bouton désactivé dit pourquoi juste en dessous : « Assignez un agent pour changer le statut. » Un bouton en cours d'action dit ce qu'il fait : « Création en cours » |
| Champs | Libellé au-dessus ; aide ou erreur en dessous. Les messages d'erreur de l'API sont déjà en français et s'affichent tels quels |
| Cartes | Une fiche : une petite icône et le titre, un trait bleu en dessous, puis le contenu. Un trait fin sépare les lignes « libellé, valeur ». Le trait de l'indicateur « En retard » devient rouge si son nombre dépasse 0 |
| Initiales | Deux lettres dans un petit carré, devant le nom de la personne. Un ticket sans agent montre un carré en pointillés avec « ? » |
| Tampons | Statut du ticket et retard SLA, colorés selon les familles du §1 |
| Priorité | Trois barres de signal et le libellé, sans couleur |
| Catégorie | Le libellé en texte simple, sans tampon ni couleur |
| Échéance | Le temps, pas seulement la date. En retard : le tampon et « de 1 j 4 h ». Dans les délais : « Dans 1 j 8 h » et la date en dessous. Terminé : « Respecté » ou « Dépassé ». Pointer la durée affiche la date complète |
| Tableaux | Deux lignes par cellule : l'essentiel, puis le détail en petit. Toute la ligne ouvre la fiche, et le titre ou le nom reste un vrai lien. Sans la place pour les colonnes (moins de 830 px), chaque ligne devient une entrée |
| Pagination | 7 places au plus : la première page, la dernière, la page courante et ses voisines, « … » pour le reste. Les deux flèches sont toujours là, désactivées aux extrémités. Sur téléphone : « Page 5 sur 50 » entre les deux flèches |
| Tableau des tickets | Un trait rouge au bord gauche signale un ticket en retard ; le filtre de statut est en onglets ; la recherche, la catégorie, la priorité et l'agent sont au-dessus ; la pagination est en bas, 8 tickets par page |
| Tableau de bord | Les chiffres en haut, puis « À traiter en priorité » à côté de « Charge par agent » (admin), et le graphique en dessous sur toute la largeur. Pour un agent, le graphique est à côté de la liste. Sur un téléphone, tout s'empile dans cet ordre |
| Graphique | Deux barres par jour : créés (bleu), puis résolus (vert à temps, rouge en retard au-dessus). Une légende nomme les trois couleurs ; pointer ou toucher un jour affiche ses chiffres ; « Voir les chiffres » ouvre le même contenu en tableau, du plus récent au plus ancien. Période de 7 ou 30 jours |
| Activité | Du plus récent au plus ancien : l'auteur, son rôle, la date, une phrase (« a rouvert le ticket »), puis une ligne « ancien → nouveau » par champ. Une description modifiée se déplie avec « Voir ». 10 entrées par page |
| Messages | Un succès apparaît en bas à droite pendant 5 secondes ; une erreur reste à côté du champ ou du bouton jusqu'à sa correction |
| États | Vide : une phrase et une action. Page trop haute : « Cette page n'existe pas » et « Voir la première page », les filtres sont gardés. Chargement : des blocs gris à la forme du contenu. Échec : « Cette page n'a pas pu s'afficher » et « Réessayer » |

## 6. Rédaction

- L'application vouvoie. Phrases courtes, jamais « Veuillez ». Un bouton dit un verbe et ce sur quoi il agit : « Créer le ticket ».
- Ni anglais ni termes techniques (API, serveur, jeton, codes d'erreur).
- **Forme des messages** : un succès dit ce qui s'est passé (« Ticket créé. ») ; une erreur dit ce qui ne va pas, puis quoi faire ; une confirmation pose une question, annonce la conséquence et propose deux boutons explicites (« Garder le ticket », « Oui, supprimer le ticket »).

**Un mot par action :**

| Mot | Usage | Jamais |
|---|---|---|
| Créer le ticket | Valider le panneau de création | Soumettre, Ajouter |
| Créer le client | Valider le dialogue de création | Soumettre, Ajouter |
| Enregistrer | Valider la modification d'un ticket ou d'un client | Sauvegarder, Mettre à jour |
| Assigner | Confier le ticket à un agent (admin) | Attribuer, Affecter |
| Retirer l'agent | Désassigner ; un ticket en cours repasse « Ouvert » | Désassigner |
| Passer en cours | Ouvert → En cours | Démarrer, Prendre |
| Marquer résolu | Ouvert ou En cours → Résolu | Terminer, Clôturer |
| Rouvrir | Résolu → En cours | Réactiver |
| Fermer le ticket | Résolu → Fermé, définitif | Archiver, Clôturer |
| Annuler | Fermer un panneau ou un dialogue sans rien changer. Le formulaire de ticket demande d'abord « Abandonner la saisie ? » si quelque chose a été modifié | Fermer (réservé au ticket) |
| Supprimer le ticket | Admin, ticket ouvert uniquement, après confirmation | Effacer |
| Ajouter le commentaire | Publier un commentaire | Envoyer, Poster |

**Libellés :**

| Objet | Libellés |
|---|---|
| Statut | Ouvert, En cours, Résolu, Fermé |
| SLA | Dans les délais, En retard, Respecté, Dépassé |
| Priorité | Basse, Moyenne, Haute |
| Catégorie | Matériel, Logiciel, Réseau, Compte et accès, Facturation, Autre |
| Rôle | Admin, Agent |
