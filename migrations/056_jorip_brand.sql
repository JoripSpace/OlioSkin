UPDATE forms SET title=replace(title,'올리오','조립화장품') WHERE slug='consultation';
UPDATE boards SET name=replace(name,'올리오','조립화장품') WHERE slug='story';
UPDATE posts SET excerpt=replace(excerpt,'올리오는','조립화장품은'), body=replace(body,'올리오는','조립화장품은'), category=replace(category,'OLIO','JORIP') WHERE board='brand' AND slug='brand-0';
UPDATE products SET name=replace(name,'올리오','조립화장품') WHERE id='12121212121212121212121212121212';
