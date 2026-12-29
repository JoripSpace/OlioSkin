import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function memoryD1(includeSite=false){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;');
  for(const file of readdirSync('migrations').filter(file=>file.endsWith('.sql')).sort()){
    if(!includeSite&&file.startsWith('030_')&&!file.includes('paid_board_access'))continue;
    sqlite.exec(readFileSync(resolve('migrations',file),'utf8'));
  }
  function prepare(sql:string){
    let values:unknown[]=[];
    const statement={sql,
      bind(...input:unknown[]){values=input;return statement;},
      async first<T>(column?:string){const row=sqlite.prepare(sql).get(...values as never[]) as Record<string,unknown>|undefined;return (column?row?.[column]:row) as T??null;},
      async all<T>(){return {success:true,results:sqlite.prepare(sql).all(...values as never[]) as T[],meta:{}};},
      async run(){const result=sqlite.prepare(sql).run(...values as never[]);return {success:true,results:[],meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}};},
    };
    return statement;
  }
  const db={prepare,async batch(statements:ReturnType<typeof prepare>[]){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(sqlite.prepare(statement.sql).columns().length ? await statement.all() : await statement.run());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
  return {db:db as unknown as D1Database,sqlite,close:()=>sqlite.close()};
}
