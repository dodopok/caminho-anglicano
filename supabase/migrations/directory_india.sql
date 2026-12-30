-- A Igreja do Sul da Índia e a do Norte da Índia são duas províncias, e agora cada uma tem a sua página.
-- Rodar depois da publicação: a carga cria as duas novas, e isto tira da lista a que juntava as duas.
UPDATE directory.organizations SET listed = false WHERE slug = 'church-of-south-india-and-church-of-north-india';
