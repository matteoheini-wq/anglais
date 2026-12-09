// Contenu de départ de l'appli (hors-ligne). Niveau B1-B2.

// Points de grammaire : utilisés aussi pour classer les fautes faites en conversation.
const TOPICS = {
  tenses: 'Present perfect ou past simple',
  forsince: 'For, since, ago',
  articles: 'Articles : a, the ou rien',
  prepositions: 'Prépositions de temps et de lieu',
  modals: 'Should, must, have to, can',
  conditionals: 'Les conditionnels (if…)',
  comparatives: 'Comparer : -er, more, the most',
  gerund: 'Verbe + -ing ou to + verbe',
  questions: 'Poser une question (do, does, did)',
  makedo: 'Make ou do',
  falsefriends: 'Les faux amis',
  saytell: 'Say, tell, speak, talk',
  wordorder: "L'ordre des mots",
  vocab: 'Choix du mot',
  other: 'Autre',
};

const LESSONS = [
  { id: 'tenses', title: TOPICS.tenses,
    body: `<p><b>Past simple</b> = une action terminée, à un moment précis du passé. On donne souvent le moment : <i>yesterday, last week, in 2022</i>.</p>
<p><i>I <b>met</b> the client yesterday.</i></p>
<p><b>Present perfect</b> (have + participe) = le passé relié au présent, sans moment précis : une expérience, un résultat, ou quelque chose qui dure encore.</p>
<p><i>I <b>have worked</b> with ten restaurants.</i> (jusqu'à maintenant)</p>
<p>⚠️ Le piège du français : « J'ai fini hier » se dit <i>I <b>finished</b> yesterday</i>, jamais <i>I have finished yesterday</i>.</p>`,
    ex: [
      { q: 'I ___ the website last Monday.', c: ['have finished', 'finished', 'finish'], a: 1, e: '« last Monday » = moment précis → past simple.' },
      { q: '___ you ever ___ to London?', c: ['Did / go', 'Have / been', 'Do / go'], a: 1, e: '« ever » = expérience de vie → present perfect.' },
      { q: 'She ___ three clients this month, and it is not over.', c: ['has signed', 'signed', 'signs'], a: 0, e: 'Le mois n\'est pas fini → present perfect.' },
      { q: 'We ___ the deal two days ago.', c: ['have closed', 'closed', 'are closing'], a: 1, e: '« ago » demande toujours le past simple.' },
      { q: 'I ___ my phone. I can\'t find it anywhere!', c: ['lost', 'have lost', 'lose'], a: 1, e: 'Résultat visible maintenant → present perfect.' },
    ] },
  { id: 'forsince', title: TOPICS.forsince,
    body: `<p>Pour dire « depuis », l'anglais utilise le <b>present perfect</b>, pas le présent.</p>
<p><b>for</b> + une durée : <i>for two years, for a week</i>.<br><b>since</b> + un point de départ : <i>since 2020, since Monday</i>.</p>
<p><i>I <b>have lived</b> here <b>for</b> three years.</i> (et pas <i>I live here since…</i>)</p>
<p><b>ago</b> = « il y a », avec le past simple : <i>I started two years <b>ago</b>.</i></p>`,
    ex: [
      { q: 'I ___ English for six months.', c: ['learn', 'have been learning', 'am learning'], a: 1, e: '« depuis six mois » → present perfect (continu ici).' },
      { q: 'He has been a coach ___ 2021.', c: ['for', 'since', 'ago'], a: 1, e: '2021 est un point de départ → since.' },
      { q: 'We met three weeks ___.', c: ['ago', 'since', 'for'], a: 0, e: '« il y a » → ago.' },
      { q: 'I have known her ___ ten years.', c: ['since', 'for', 'during'], a: 1, e: 'Une durée → for.' },
      { q: 'How long ___ here?', c: ['do you work', 'have you worked', 'are you working'], a: 1, e: '« Depuis combien de temps » → present perfect.' },
    ] },
  { id: 'articles', title: TOPICS.articles,
    body: `<p>On ne met <b>pas d'article</b> pour parler d'une chose en général : <i><b>Sport</b> is good for <b>health</b>.</i> (« Le sport est bon pour la santé »)</p>
<p><b>the</b> = une chose précise, connue : <i><b>The</b> website you made is great.</i></p>
<p><b>a / an</b> = un, une (et pour les métiers) : <i>I am <b>a</b> web designer.</i></p>
<p>⚠️ Piège : <i>I am web designer</i> → il manque <b>a</b>.</p>`,
    ex: [
      { q: '___ stress can hurt your sleep.', c: ['The', '—', 'A'], a: 1, e: 'Le stress en général → pas d\'article.' },
      { q: 'I am ___ student.', c: ['—', 'the', 'a'], a: 2, e: 'Métier / statut → a.' },
      { q: 'Can you send me ___ invoice we talked about?', c: ['the', 'an', '—'], a: 0, e: 'Une facture précise, connue → the.' },
      { q: 'I go to ___ gym three times a week.', c: ['—', 'the', 'a'], a: 1, e: 'Expression figée : go to the gym.' },
      { q: 'He gave me ___ good advice.', c: ['a', '—', 'an'], a: 1, e: '« advice » est indénombrable : pas de « a ». On dit « a piece of advice ».' },
    ] },
  { id: 'prepositions', title: TOPICS.prepositions,
    body: `<p><b>at</b> + une heure : <i>at 6 pm, at night</i><br><b>on</b> + un jour, une date : <i>on Monday, on 3 May</i><br><b>in</b> + mois, année, saison, partie de journée : <i>in June, in 2025, in the morning</i></p>
<p>Lieux : <b>at</b> un point (<i>at work, at the office</i>), <b>in</b> un espace (<i>in Paris, in the room</i>), <b>on</b> une surface (<i>on the table, on Instagram</i>).</p>`,
    ex: [
      { q: 'The meeting is ___ Tuesday.', c: ['in', 'on', 'at'], a: 1, e: 'Un jour → on.' },
      { q: 'Let\'s call ___ 10 am.', c: ['at', 'on', 'in'], a: 0, e: 'Une heure → at.' },
      { q: 'I post videos ___ Instagram.', c: ['in', 'at', 'on'], a: 2, e: 'Une plateforme → on.' },
      { q: 'I train ___ the morning.', c: ['on', 'in', 'at'], a: 1, e: 'Partie de la journée → in.' },
      { q: 'She is ___ work right now.', c: ['at', 'in', 'on'], a: 0, e: 'Expression : at work.' },
    ] },
  { id: 'modals', title: TOPICS.modals,
    body: `<p><b>should</b> = conseil : <i>You <b>should</b> sleep more.</i></p>
<p><b>must</b> = obligation qu'on se donne / forte : <i>I <b>must</b> finish today.</i><br><b>have to</b> = obligation extérieure : <i>I <b>have to</b> wear a uniform.</i></p>
<p>⚠️ <b>mustn't</b> = interdit. <b>don't have to</b> = pas obligé.</p>
<p>Après un modal : verbe sans « to » : <i>I can <b>help</b></i> (pas <i>can to help</i>).</p>`,
    ex: [
      { q: 'You ___ drink more water, it\'s good for recovery.', c: ['should', 'must to', 'have'], a: 0, e: 'Un conseil → should.' },
      { q: 'You ___ pay now, you can pay next week.', c: ['mustn\'t', 'don\'t have to', 'shouldn\'t to'], a: 1, e: 'Pas obligé → don\'t have to.' },
      { q: 'I can ___ you with your website.', c: ['to help', 'helping', 'help'], a: 2, e: 'Après can : verbe sans to.' },
      { q: 'You ___ smoke here. It\'s forbidden.', c: ['mustn\'t', 'don\'t have to', 'shouldn\'t have'], a: 0, e: 'Interdiction → mustn\'t.' },
      { q: 'In my job, I ___ answer clients quickly.', c: ['have to', 'should to', 'must to'], a: 0, e: 'Obligation liée au travail → have to.' },
    ] },
  { id: 'conditionals', title: TOPICS.conditionals,
    body: `<p><b>Réel / probable</b> : if + présent, will + verbe<br><i>If you <b>sign</b> today, I <b>will start</b> tomorrow.</i></p>
<p><b>Imaginaire</b> : if + past simple, would + verbe<br><i>If I <b>had</b> more time, I <b>would train</b> every day.</i></p>
<p>⚠️ Jamais <b>will</b> ni <b>would</b> juste après <b>if</b> : <i>If I would have…</i> ✗</p>`,
    ex: [
      { q: 'If you ___ me your logo, I will add it.', c: ['will send', 'send', 'would send'], a: 1, e: 'Après if (réel) → présent.' },
      { q: 'If I ___ rich, I would travel more.', c: ['am', 'were', 'will be'], a: 1, e: 'Imaginaire → past (were est le plus correct).' },
      { q: 'If it rains, we ___ the match.', c: ['will cancel', 'would cancel', 'cancel will'], a: 0, e: 'Réel → will.' },
      { q: 'What would you do if you ___ your job?', c: ['lose', 'lost', 'will lose'], a: 1, e: 'Imaginaire → past simple.' },
      { q: 'If you train regularly, you ___ progress.', c: ['would', 'will', 'are'], a: 1, e: 'Réel → will.' },
    ] },
  { id: 'comparatives', title: TOPICS.comparatives,
    body: `<p>Mots courts : <b>-er / the -est</b> : <i>fast → faster → the fastest</i></p>
<p>Mots longs : <b>more / the most</b> : <i>expensive → more expensive → the most expensive</i></p>
<p>Irréguliers : <i>good → better → the best</i>, <i>bad → worse → the worst</i>.</p>
<p>« que » = <b>than</b> : <i>cheaper <b>than</b> Wix</i> (pas <i>that</i>).</p>`,
    ex: [
      { q: 'My offer is cheaper ___ theirs.', c: ['that', 'than', 'then'], a: 1, e: '« que » → than.' },
      { q: 'This is the ___ solution for you.', c: ['more good', 'better', 'best'], a: 2, e: 'Superlatif de good → the best.' },
      { q: 'Running is ___ than walking.', c: ['more hard', 'harder', 'hardest'], a: 1, e: 'Mot court → -er.' },
      { q: 'It\'s the ___ restaurant in town.', c: ['most popular', 'popularest', 'more popular'], a: 0, e: 'Mot long → the most.' },
      { q: 'I feel ___ today than yesterday.', c: ['worst', 'more bad', 'worse'], a: 2, e: 'bad → worse.' },
    ] },
  { id: 'gerund', title: TOPICS.gerund,
    body: `<p>Certains verbes sont suivis de <b>-ing</b> : <i>enjoy, avoid, finish, suggest, keep</i><br><i>I enjoy <b>training</b>.</i></p>
<p>D'autres de <b>to + verbe</b> : <i>want, decide, need, plan, hope</i><br><i>I want <b>to improve</b>.</i></p>
<p>Après une préposition : toujours <b>-ing</b> : <i>I'm interested in <b>working</b> with you.</i> <i>Thanks for <b>coming</b>.</i></p>
<p>⚠️ <i>I look forward to <b>hearing</b> from you</i> (to est ici une préposition).</p>`,
    ex: [
      { q: 'I enjoy ___ with new clients.', c: ['to work', 'working', 'work'], a: 1, e: 'enjoy + -ing.' },
      { q: 'We decided ___ the price.', c: ['lowering', 'to lower', 'lower'], a: 1, e: 'decide + to.' },
      { q: 'I look forward to ___ you.', c: ['meet', 'meeting', 'met'], a: 1, e: 'look forward to + -ing.' },
      { q: 'Thanks for ___ me.', c: ['calling', 'to call', 'call'], a: 0, e: 'Après for (préposition) → -ing.' },
      { q: 'You should avoid ___ too much sugar.', c: ['to eat', 'eating', 'eat'], a: 1, e: 'avoid + -ing.' },
    ] },
  { id: 'questions', title: TOPICS.questions,
    body: `<p>En anglais, on ne pose pas une question avec l'intonation seule. On ajoute <b>do / does / did</b> devant le sujet.</p>
<p><i><b>Do</b> you need a website?</i> · <i>What <b>does</b> she want?</i> · <i>When <b>did</b> you start?</i></p>
<p>Avec be et les modals, on inverse : <i><b>Are</b> you ready? <b>Can</b> you help?</i></p>
<p>⚠️ Après does/did, le verbe reste à la base : <i>Does he <b>work</b>?</i> (pas <i>works</i>)</p>`,
    ex: [
      { q: '___ you have a website?', c: ['Are', 'Do', 'Have'], a: 1, e: 'Verbe have (posséder) → do.' },
      { q: 'Where ___ he live?', c: ['does', 'do', 'is'], a: 0, e: '3e personne → does.' },
      { q: 'What time did you ___ up?', c: ['woke', 'wake', 'waking'], a: 1, e: 'Après did → base verbale.' },
      { q: 'How much ___ it cost?', c: ['is', 'does', 'do'], a: 1, e: 'it → does.' },
      { q: '___ you available tomorrow?', c: ['Do', 'Are', 'Have'], a: 1, e: 'available est un adjectif → be.' },
    ] },
  { id: 'makedo', title: TOPICS.makedo,
    body: `<p><b>make</b> = créer, fabriquer, produire : <i>make a website, make money, make a decision, make a mistake</i></p>
<p><b>do</b> = une activité, une tâche : <i>do sport, do my homework, do business, do a good job</i></p>
<p>Ce sont souvent des expressions à apprendre par cœur.</p>`,
    ex: [
      { q: 'I ___ a mistake in the invoice.', c: ['did', 'made', 'had'], a: 1, e: 'make a mistake.' },
      { q: 'Do you ___ sport?', c: ['do', 'make', 'play'], a: 0, e: 'do sport.' },
      { q: 'We need to ___ a decision today.', c: ['do', 'take', 'make'], a: 2, e: 'make a decision (take est aussi accepté en anglais britannique).' },
      { q: 'You ___ a great job!', c: ['made', 'did', 'had'], a: 1, e: 'do a good job.' },
      { q: 'I want to ___ more money.', c: ['make', 'do', 'win'], a: 0, e: 'make money (« win » = gagner un match).' },
    ] },
  { id: 'falsefriends', title: TOPICS.falsefriends,
    body: `<p>Des mots qui ressemblent au français mais veulent dire autre chose :</p>
<p><b>actually</b> = en fait (pas « actuellement » → <i>currently</i>)<br><b>eventually</b> = finalement (pas « éventuellement » → <i>possibly</i>)<br><b>library</b> = bibliothèque (librairie → <i>bookshop</i>)<br><b>sensible</b> = raisonnable (sensible → <i>sensitive</i>)<br><b>to attend</b> = assister à (attendre → <i>to wait</i>)<br><b>a lecture</b> = un cours magistral (une lecture → <i>reading</i>)</p>`,
    ex: [
      { q: 'I am ___ working on two websites. (actuellement)', c: ['actually', 'currently', 'eventually'], a: 1, e: 'actuellement → currently.' },
      { q: 'I ___ the meeting yesterday. (j\'ai assisté)', c: ['attended', 'assisted', 'waited'], a: 0, e: 'assister à → attend.' },
      { q: 'She is very ___ to criticism. (sensible)', c: ['sensible', 'sensitive', 'sentimental'], a: 1, e: 'sensible (émotion) → sensitive.' },
      { q: 'After many tries, he ___ succeeded. (finalement)', c: ['eventually', 'possibly', 'actually'], a: 0, e: 'finalement → eventually.' },
      { q: 'I\'m ___ a book about sleep. (je lis)', c: ['lecturing', 'reading', 'reviewing'], a: 1, e: 'lire → read.' },
    ] },
  { id: 'saytell', title: TOPICS.saytell,
    body: `<p><b>say</b> quelque chose : <i>He <b>said</b> that it was fine.</i><br><b>tell</b> quelqu'un : <i>He <b>told me</b> that it was fine.</i></p>
<p><b>speak</b> une langue / de façon formelle : <i>I speak English.</i><br><b>talk</b> = discuter : <i>Let's <b>talk</b> about your project.</i></p>
<p>⚠️ <i>He said me</i> ✗ → <i>He told me</i> ✓</p>`,
    ex: [
      { q: 'She ___ me the price.', c: ['said', 'told', 'spoke'], a: 1, e: 'tell + personne.' },
      { q: 'He ___ that he was busy.', c: ['told', 'said', 'talked'], a: 1, e: 'say + ce qui est dit.' },
      { q: 'Do you ___ Spanish?', c: ['talk', 'say', 'speak'], a: 2, e: 'Une langue → speak.' },
      { q: 'Let\'s ___ about your goals.', c: ['talk', 'tell', 'say'], a: 0, e: 'Discuter de → talk about.' },
      { q: 'Can you ___ me a story?', c: ['say', 'tell', 'speak'], a: 1, e: 'tell a story.' },
    ] },
];

// Cartes de vocabulaire de départ : [français, anglais, exemple]
const SEED_VOCAB = [
  // Clients et vente
  ['un devis', 'a quote', 'I will send you a quote by Friday.'],
  ['une facture', 'an invoice', 'The invoice is attached to this email.'],
  ['un tarif, un prix fixé', 'a rate', 'My daily rate is 300 euros.'],
  ['conclure une vente', 'to close a deal', 'We closed the deal after two calls.'],
  ['un prospect', 'a lead', 'I got five new leads this week.'],
  ['un rendez-vous (pro)', 'a meeting / an appointment', 'Can we book a meeting for Tuesday?'],
  ['relancer quelqu\'un', 'to follow up', 'I\'m just following up on my last email.'],
  ['une échéance, une date limite', 'a deadline', 'The deadline is next Monday.'],
  ['négocier', 'to negotiate', 'We can negotiate the price.'],
  ['une réduction', 'a discount', 'I can offer you a 10% discount.'],
  ['abordable', 'affordable', 'The package is affordable for small shops.'],
  ['une objection', 'an objection', 'What is your main objection?'],
  ['ça vaut le coup', 'it\'s worth it', 'It\'s an investment, but it\'s worth it.'],
  ['un retour, un avis', 'feedback', 'Thanks for your feedback!'],
  ['un client (qui paie un service)', 'a client', 'I work with local clients.'],
  ['mettre en avant', 'to highlight', 'Your website should highlight your menu.'],
  ['augmenter (les ventes)', 'to boost', 'This will boost your bookings.'],
  ['la concurrence', 'the competition', 'Your competition already has a website.'],
  ['un essai gratuit', 'a free trial', 'You can start with a free trial.'],
  ['être d\'accord sur', 'to agree on', 'We agreed on the price.'],
  ['tenir quelqu\'un au courant', 'to keep someone posted', 'I\'ll keep you posted.'],
  ['prendre en charge, gérer', 'to handle', 'I can handle everything for you.'],
  ['un cahier des charges', 'a brief / specifications', 'Send me a short brief.'],
  ['la mise en ligne', 'the launch / going live', 'The site goes live on Monday.'],
  ['un acompte', 'a deposit', 'I ask for a 30% deposit.'],
  // Santé, sport, mental
  ['la récupération', 'recovery', 'Sleep is key for recovery.'],
  ['s\'échauffer', 'to warm up', 'Always warm up before a match.'],
  ['des courbatures', 'sore muscles / soreness', 'I have sore legs after leg day.'],
  ['une blessure', 'an injury', 'He is back from an injury.'],
  ['se blesser', 'to get injured', 'I got injured during the game.'],
  ['l\'endurance', 'stamina / endurance', 'Running improves your stamina.'],
  ['la force', 'strength', 'Strength training builds muscle.'],
  ['la souplesse', 'flexibility', 'Stretching helps flexibility.'],
  ['l\'état d\'esprit', 'mindset', 'Your mindset changes everything.'],
  ['la santé mentale', 'mental health', 'Mental health matters as much as fitness.'],
  ['être épuisé', 'to be exhausted / burned out', 'I was completely burned out.'],
  ['l\'anxiété', 'anxiety', 'Exercise can reduce anxiety.'],
  ['la régularité', 'consistency', 'Consistency beats intensity.'],
  ['une habitude', 'a habit', 'Building a habit takes time.'],
  ['se dépasser', 'to push yourself', 'You need to push yourself a bit.'],
  ['tenir bon', 'to stick with it', 'It\'s hard at first, but stick with it.'],
  ['le sommeil', 'sleep', 'I need eight hours of sleep.'],
  ['avoir du mal à dormir', 'to struggle to sleep', 'I struggle to sleep before a match.'],
  ['repousser à plus tard', 'to procrastinate', 'I tend to procrastinate.'],
  ['se concentrer sur', 'to focus on', 'Focus on one thing at a time.'],
  ['la prise de muscle', 'muscle gain', 'Protein helps muscle gain.'],
  ['un objectif', 'a goal', 'My goal is to run 10 km.'],
  ['une salle de sport', 'a gym', 'I go to the gym three times a week.'],
  // Conversation de tous les jours
  ['ça dépend', 'it depends', 'It depends on the client.'],
  ['en fait', 'actually', 'Actually, I prefer the first option.'],
  ['je n\'arrive pas à', 'I can\'t manage to', 'I can\'t manage to wake up early.'],
  ['avoir hâte de', 'to look forward to', 'I\'m looking forward to it!'],
  ['découvrir, trouver', 'to figure out', 'I need to figure out a solution.'],
  ['abandonner', 'to give up', 'Don\'t give up now.'],
  ['se rendre compte', 'to realize', 'I realized I was wrong.'],
  ['ça me va', 'that works for me', 'Tuesday at 3? That works for me.'],
  ['au fait', 'by the way', 'By the way, did you see my message?'],
  ['de toute façon', 'anyway', 'Anyway, let\'s move on.'],
  ['je suis partant', 'I\'m in', 'A game tonight? I\'m in!'],
  ['pas de souci', 'no worries', 'No worries, take your time.'],
];

// Phrases pour la dictée (écoute) : [anglais, français].
const DICTATION = [
  ['I usually go to the gym after work.', 'D\'habitude, je vais à la salle après le travail.'],
  ['Could you send me the quote by Friday?', 'Tu pourrais m\'envoyer le devis d\'ici vendredi ?'],
  ['We have been working on this project for two weeks.', 'On travaille sur ce projet depuis deux semaines.'],
  ['If you sign today, I can start on Monday.', 'Si tu signes aujourd\'hui, je peux commencer lundi.'],
  ['Sleep is the most underrated part of recovery.', 'Le sommeil est la partie la plus sous-estimée de la récupération.'],
  ['I would rather pay a bit more for better quality.', 'Je préfère payer un peu plus pour une meilleure qualité.'],
  ['She told me she had already booked a table.', 'Elle m\'a dit qu\'elle avait déjà réservé une table.'],
  ['How long have you been running your restaurant?', 'Depuis combien de temps tu tiens ton restaurant ?'],
  ['The website should load quickly on a phone.', 'Le site doit se charger vite sur un téléphone.'],
  ['Let me know if you have any questions.', 'Dis-moi si tu as des questions.'],
  ['I didn\'t expect the meeting to last so long.', 'Je ne pensais pas que la réunion durerait aussi longtemps.'],
  ['You don\'t have to decide right now.', 'Tu n\'es pas obligé de décider tout de suite.'],
  ['Consistency is more important than motivation.', 'La régularité compte plus que la motivation.'],
  ['We\'re fully booked on Saturday evenings.', 'On est complet le samedi soir.'],
  ['He has been struggling with his knee since the match.', 'Il a des soucis au genou depuis le match.'],
  ['What would you change about your current website?', 'Qu\'est-ce que tu changerais sur ton site actuel ?'],
  ['I\'m looking forward to hearing from you.', 'J\'attends ton retour avec impatience.'],
  ['It\'s worth investing in a good pair of running shoes.', 'Ça vaut le coup d\'investir dans une bonne paire de chaussures de course.'],
  ['Most of my clients find me through Instagram.', 'La plupart de mes clients me trouvent via Instagram.'],
  ['Take a deep breath and focus on the next step.', 'Respire profondément et concentre-toi sur la prochaine étape.'],
  ['The more you practice, the easier it gets.', 'Plus tu t\'entraînes, plus ça devient facile.'],
  ['I\'ll keep you posted about the launch date.', 'Je te tiens au courant de la date de lancement.'],
  ['They were thinking about opening a second restaurant.', 'Ils pensaient ouvrir un deuxième restaurant.'],
  ['Could we move our call to Thursday afternoon?', 'On pourrait déplacer notre appel à jeudi après-midi ?'],
  ['Stretching after training helps you recover faster.', 'S\'étirer après l\'entraînement aide à récupérer plus vite.'],
  ['I used to play football every weekend.', 'Avant, je jouais au foot tous les week-ends.'],
  ['Don\'t hesitate to call me if anything comes up.', 'N\'hésite pas à m\'appeler s\'il y a quoi que ce soit.'],
  ['Your menu would look great on the home page.', 'Ton menu rendrait très bien sur la page d\'accueil.'],
  ['Mental health is just as important as physical health.', 'La santé mentale est tout aussi importante que la santé physique.'],
  ['I\'m not sure I understood, could you say that again?', 'Je ne suis pas sûr d\'avoir compris, tu peux répéter ?'],
];

// Phrases de prononciation, avec le son travaillé (sons difficiles pour un francophone).
const PRONUNCIATION = [
  { s: 'I think this is the third thing they thought about.', f: 'Le son « th »' },
  { s: 'He has a huge house on the hill.', f: 'Le « h » qui s\'entend' },
  { s: 'I worked, I played, and I wanted more.', f: 'Les fins en -ed' },
  { s: 'Ship the sheep, not the cheap chip.', f: 'i court / i long' },
  { s: 'The world needs more words and work.', f: 'Le son « w » et « or »' },
  { s: 'Thank you for thinking of me.', f: 'Le son « th »' },
  { s: 'Would you like to book a full week?', f: 'ou court / ou long' },
  { s: 'Your website will really help your restaurant.', f: 'Le « r » anglais' },
  { s: 'I usually eat healthy food at home.', f: 'Le « h » et l\'accent tonique' },
  { s: 'Comfortable, vegetable, interesting, different.', f: 'Les syllabes qu\'on avale' },
  { s: 'Three free throws through the hoop.', f: 'th + r' },
  { s: 'Can you check the schedule with the chef?', f: 'ch, sch, sh' },
  { s: 'Breathe in, breathe out, and focus on your breath.', f: 'th sourd / sonore' },
  { s: 'Her purpose is to serve thirty customers.', f: 'Le son « eur » anglais' },
  { s: 'I\'d like to develop my business this year.', f: 'Accent tonique : deVELop, BUSiness' },
  { s: 'Hotel, photograph, photographer, photographic.', f: 'L\'accent tonique qui bouge' },
  { s: 'Let\'s meet at eight at the gate.', f: 'Le son « ei »' },
  { s: 'Walk, work, woke, wok.', f: 'Les voyelles proches' },
  { s: 'I\'ve already sent the invoice.', f: 'Le « v » et les liaisons' },
  { s: 'What do you want to do?', f: 'La parole rapide : whaddaya' },
];

// Sujets de conversation proposés.
const SCENARIOS = [
  { id: 'free', icon: '💬', title: 'Discussion libre', fr: 'Parle de ce que tu veux.', prompt: 'A free, friendly conversation. Let the user pick the topic; if they have nothing to say, ask them about their day.' },
  { id: 'surprise', icon: '🎲', title: 'Surprends-moi', fr: 'L\'IA choisit un sujet.', prompt: 'Pick an interesting, everyday topic yourself (vary it each time: food, travel, movies, ambitions, habits, a funny dilemma…) and open the conversation with a question.' },
  { id: 'pitch', icon: '🧑‍💻', title: 'Vendre un site web', fr: 'Tu présentes ton offre à un restaurateur.', prompt: 'Role-play. You are Mark, owner of a small Italian restaurant in London with no website. The user is a freelance web designer trying to sell you a website. Be friendly but a bit skeptical about the price and the usefulness. Raise realistic objections one at a time.' },
  { id: 'objections', icon: '🛡️', title: 'Répondre aux objections', fr: 'Un client trouve ça trop cher.', prompt: 'Role-play. You are Sarah, owner of a hair salon. You received the user\'s quote for a website and think it is too expensive. You also say Instagram is enough. The user must convince you. Push back realistically but be convinceable by good arguments.' },
  { id: 'call', icon: '📞', title: 'Premier appel client', fr: 'Découvrir les besoins d\'un client.', prompt: 'Role-play. You are Tom, who runs a small gym and called the user (a web designer) because you want a new website. Answer the user\'s discovery questions; reveal your needs only when asked good questions.' },
  { id: 'coach', icon: '🏋️', title: 'Parler sport', fr: 'Entraînement, futsal, objectifs.', prompt: 'A conversation between two sport lovers. Talk about training, futsal, running, recovery and goals. Ask the user about their routine.' },
  { id: 'mind', icon: '🧠', title: 'Santé et mental', fr: 'Sommeil, stress, habitudes.', prompt: 'A thoughtful conversation about mental health, sleep, stress, habits and motivation, like two friends who care about performance and well-being. Ask about the user\'s opinions and experiences.' },
  { id: 'insta', icon: '🎥', title: 'Expliquer un Reel', fr: 'Explique une idée santé en anglais.', prompt: 'You are a curious follower. The user creates Instagram content about physical and mental health. Ask them to explain one of their ideas, then ask follow-up questions as an English-speaking follower would.' },
  { id: 'travel', icon: '✈️', title: 'Voyage', fr: 'Hôtel, restaurant, imprévus.', prompt: 'Role-play a travel situation in an English-speaking country (hotel check-in with a problem, ordering at a restaurant, asking for directions). You play the staff or the local. Pick one situation and start.' },
  { id: 'interview', icon: '🤝', title: 'Entretien / networking', fr: 'Te présenter de façon pro.', prompt: 'Role-play a networking event. You are Emma, a marketing manager. Ask the user who they are, what they do, their projects and ambitions.' },
];
