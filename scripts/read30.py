import sqlite3
c=sqlite3.connect('file:data/spu_agents.db?mode=ro',uri=True)
print('SQLite  /  data/spu_agents.db  /  READ ONLY')
q='SELECT count(*), sum(json_array_length(products_json)) FROM opc_shops WHERE sample=1'
print(q)
print('Sample shops: %s    Products: %s'%c.execute(q).fetchone())
print('Integrity:',c.execute('pragma quick_check').fetchone()[0])
