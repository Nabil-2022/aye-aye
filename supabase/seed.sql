insert into public.prompt_packs (slug, title, description, prompts)
values
  ('apero-classique', 'Apero classique', 'Questions legeres pour lancer une room entre amis.', '[
    {"key":"ambiance-01","text":"Qui met le plus vite l''ambiance dans un groupe ?"},
    {"key":"ambiance-02","text":"Qui arriverait en retard meme a son propre anniversaire ?"},
    {"key":"ambiance-03","text":"Qui raconte les meilleures anecdotes ?"},
    {"key":"ambiance-04","text":"Qui choisirait le restaurant pour tout le monde ?"},
    {"key":"ambiance-05","text":"Qui transforme toujours un plan simple en aventure ?"}
  ]'::jsonb),
  ('bureau-soft', 'Bureau soft', 'Superlatifs gentils pour collegues proches.', '[
    {"key":"bureau-01","text":"Qui trouve toujours une solution au dernier moment ?"},
    {"key":"bureau-02","text":"Qui a le meilleur sens du timing en reunion ?"},
    {"key":"bureau-03","text":"Qui survivrait le mieux a une panne de cafe ?"},
    {"key":"bureau-04","text":"Qui ferait le meilleur pitch improvise ?"},
    {"key":"bureau-05","text":"Qui garde son calme quand tout part de travers ?"}
  ]'::jsonb),
  ('famille-dimanche', 'Famille dimanche', 'Prompts familiaux sans malaise.', '[
    {"key":"famille-01","text":"Qui garde le mieux les secrets de famille ?"},
    {"key":"famille-02","text":"Qui cuisine le plat dont tout le monde parle ?"},
    {"key":"famille-03","text":"Qui lance les plus grands debats a table ?"},
    {"key":"famille-04","text":"Qui prend toujours les meilleures photos ?"},
    {"key":"famille-05","text":"Qui organise le mieux les vacances ?"}
  ]'::jsonb),
  ('voyage-groupe', 'Voyage en groupe', 'Pour preparer ou refaire un voyage ensemble.', '[
    {"key":"voyage-01","text":"Qui ferait le meilleur guide touristique ?"},
    {"key":"voyage-02","text":"Qui oublie toujours quelque chose dans sa valise ?"},
    {"key":"voyage-03","text":"Qui trouve les meilleurs plans pas chers ?"},
    {"key":"voyage-04","text":"Qui dormirait dans n''importe quelles conditions ?"},
    {"key":"voyage-05","text":"Qui propose toujours l''activite inattendue ?"}
  ]'::jsonb),
  ('soiree-jeux', 'Soiree jeux', 'Pour groupes joueurs et mauvaise foi assumee.', '[
    {"key":"jeux-01","text":"Qui lit les regles avec le plus de serieux ?"},
    {"key":"jeux-02","text":"Qui negocie meme quand ce n''est pas permis ?"},
    {"key":"jeux-03","text":"Qui gagne sans comprendre comment ?"},
    {"key":"jeux-04","text":"Qui soupconne tout le monde trop vite ?"},
    {"key":"jeux-05","text":"Qui ferait la meilleure alliance secrete ?"}
  ]'::jsonb),
  ('promo-ecole', 'Promo ecole', 'Questions douces pour classes, promos et assos.', '[
    {"key":"promo-01","text":"Qui prend les meilleures notes ?"},
    {"key":"promo-02","text":"Qui pose la question que tout le monde avait en tete ?"},
    {"key":"promo-03","text":"Qui connait toujours la date du rendu ?"},
    {"key":"promo-04","text":"Qui motive le groupe avant un examen ?"},
    {"key":"promo-05","text":"Qui ferait le meilleur delegue surprise ?"}
  ]'::jsonb),
  ('coloc-maison', 'Coloc maison', 'Pour colocs et groupes qui partagent un quotidien.', '[
    {"key":"coloc-01","text":"Qui range quand personne ne regarde ?"},
    {"key":"coloc-02","text":"Qui lance la meilleure playlist de menage ?"},
    {"key":"coloc-03","text":"Qui sait toujours ce qu''il reste dans le frigo ?"},
    {"key":"coloc-04","text":"Qui transforme un diner simple en festin ?"},
    {"key":"coloc-05","text":"Qui negocie le mieux les horaires de salle de bain ?"}
  ]'::jsonb),
  ('best-of-safe', 'Best of safe', 'Pack transversal pour une premiere demo MVP.', '[
    {"key":"best-01","text":"Qui a le rire le plus contagieux ?"},
    {"key":"best-02","text":"Qui donne les meilleurs conseils ?"},
    {"key":"best-03","text":"Qui a toujours une recommandation parfaite ?"},
    {"key":"best-04","text":"Qui serait le plus calme dans une emission de survie ?"},
    {"key":"best-05","text":"Qui rend un groupe plus vivant sans effort ?"}
  ]'::jsonb)
on conflict (slug) do update
set title = excluded.title,
    description = excluded.description,
    prompts = excluded.prompts,
    is_active = true;
