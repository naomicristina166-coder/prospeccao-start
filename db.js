// Camada fina sobre o Supabase com a mesma "cara" do banco antigo:
// db.collection('leads').add({...}), .doc(id).set/update/delete, .onSnapshot(cb)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});

function collection(name) {
  const table = 'start_' + name;
  const cache = new Map();
  const doc = id => ({
    async set(data) {
      const { error } = await supabase.from(table).upsert({ id, data, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async update(patch) {
      const cur = cache.get(id);
      if (!cur) {
        const { data: row, error } = await supabase.from(table).select('data').eq('id', id).single();
        if (error) throw error;
        cache.set(id, row.data);
      }
      const data = { ...cache.get(id), ...patch };
      const { error } = await supabase.from(table).update({ data, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    async delete() {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
    }
  });
  return {
    doc,
    async add(data) {
      const { data: row, error } = await supabase.from(table).insert({ data }).select('id').single();
      if (error) throw error;
      return { id: row.id };
    },
    async bulkUpsert(rows) {
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await supabase.from(table).upsert(rows.slice(i, i + 200));
        if (error) throw error;
      }
    },
    onSnapshot(cb, onErr) {
      const load = async () => {
        const { data: rows, error } = await supabase.from(table).select('id,data').limit(10000);
        if (error) { onErr && onErr(error); return; }
        cache.clear();
        rows.forEach(r => cache.set(r.id, r.data));
        cb({ docs: rows.map(r => ({ id: r.id, data: () => r.data })) });
      };
      load();
      let t;
      const ch = supabase.channel('rt-' + table)
        .on('postgres_changes', { event: '*', schema: 'public', table }, () => { clearTimeout(t); t = setTimeout(load, 300); })
        .subscribe();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
      return () => supabase.removeChannel(ch);
    }
  };
}

export const db = { collection };
