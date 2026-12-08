// Achievements: contest results and hackathons, with the students on the team (achievement_members).
import { supabase } from '../lib/supabase.js';
import { formatDate } from '../lib/data.js';
import { h, table, thumb, toast, formDialog, confirmAction, resolveImage, removeImage, errorMessage } from './ui.js';

const CATEGORIES = { 'competitive-programming': 'Competitive programming', hackathon: 'Hackathon' };
const LEAD = 'Lead';
const batchLabel = (b) => (b.year ? `${b.name} ${b.year}` : b.name);

export async function achievementsView(panel) {
  let rows = [];
  let batches = [];
  let students = [];

  const categoryFilter = h(
    'select',
    { 'aria-label': 'Filter by category', class: 'aselect' },
    h('option', { value: '', text: 'All categories' }),
    ...Object.entries(CATEGORIES).map(([value, text]) => h('option', { value, text })),
  );
  const search = h('input', { type: 'search', class: 'asearch', placeholder: 'Search title, organiser, team or members', 'aria-label': 'Search achievements' });
  const count = h('p', { class: 'toolbar__count' });
  const listBox = h('div');

  panel.replaceChildren(
    h(
      'div',
      { class: 'panel__head' },
      h('div', {}, h('h1', { class: 'panel__title', text: 'Achievements' }), h('p', { class: 'panel__intro', text: 'Contest results and hackathons. They show on the Achievements pages, on the batch page and on each team member\'s profile.' })),
      h('button', { type: 'button', class: 'abtn abtn--primary', text: 'Add achievement', onclick: () => edit(null) }),
    ),
    h('div', { class: 'toolbar' }, categoryFilter, search, count),
    listBox,
  );

  async function load() {
    const [a, b, s] = await Promise.all([
      supabase
        .from('achievements')
        .select('*, batch:batches(name, year), members:achievement_members(student_id, role, student:students(full_name))')
        .order('achieved_on', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false }),
      supabase.from('batches').select('id, name, year').order('year', { ascending: false, nullsFirst: false }).order('sort_order'),
      supabase.from('students').select('id, full_name, batch:batches(name, year)').order('full_name'),
    ]);
    const error = a.error || b.error || s.error;
    if (error) return toast(errorMessage(error), 'error');
    rows = a.data;
    batches = b.data;
    students = s.data;
    draw();
  }

  function draw() {
    const term = search.value.trim().toLowerCase();
    const shown = rows.filter((r) => {
      if (categoryFilter.value && r.category !== categoryFilter.value) return false;
      if (!term) return true;
      return [r.title, r.organiser, r.result, r.team_name, ...r.members.map((m) => m.student?.full_name)].some((v) => (v || '').toLowerCase().includes(term));
    });
    count.textContent = `${shown.length} of ${rows.length}`;
    listBox.replaceChildren(
      table(
        [
          { label: 'Image', render: (r) => thumb(r.image_path) },
          { label: 'Title', render: (r) => (r.is_sample ? `${r.title} (sample)` : r.title) },
          { label: 'Category', render: (r) => CATEGORIES[r.category] || r.category },
          { label: 'Result', render: (r) => r.result },
          { label: 'Date', render: (r) => (r.achieved_on ? formatDate(r.achieved_on) : '') },
          { label: 'Batch', render: (r) => (r.batch ? batchLabel(r.batch) : '') },
          { label: 'Team', render: (r) => [r.team_name, r.members.map((m) => m.student?.full_name).filter(Boolean).join(', ')].filter(Boolean).join(': ') },
          { label: 'Featured', render: (r) => (r.is_featured ? 'Yes' : '') },
          { label: 'On site', render: (r) => (r.is_published ? 'Yes' : 'No') },
        ],
        shown,
        (row) => [
          h('button', { type: 'button', class: 'abtn abtn--small', text: 'Edit', onclick: () => edit(row) }),
          h('button', { type: 'button', class: 'abtn abtn--small abtn--danger', text: 'Delete', onclick: () => remove(row) }),
        ],
      ),
    );
  }
  categoryFilter.addEventListener('change', draw);
  search.addEventListener('input', draw);

  async function edit(row) {
    const lead = row?.members.find((m) => m.role === LEAD)?.student_id || '';
    const studentOptions = students.map((s) => ({ value: s.id, label: s.batch ? `${s.full_name} (${batchLabel(s.batch)})` : s.full_name }));
    const saved = await formDialog({
      title: row ? `Edit ${row.title}` : 'Add achievement',
      values: row
        ? { ...row, batch_id: row.batch_id || '', members: row.members.map((m) => m.student_id), lead }
        : { category: categoryFilter.value || 'competitive-programming', is_published: true },
      fields: [
        { name: 'category', label: 'Category', type: 'select', required: true, options: Object.entries(CATEGORIES).map(([value, label]) => ({ value, label })) },
        { name: 'title', label: 'Contest or hackathon', required: true, placeholder: 'ICPC Asia Chennai Regional 2025', wide: true },
        { name: 'organiser', label: 'Organiser', placeholder: 'ICPC' },
        { name: 'result', label: 'Result', required: true, placeholder: 'Winner, or Rank 38 of 412 teams' },
        { name: 'position', label: 'Position (optional)', type: 'number', step: 1, min: 1, placeholder: '1', hint: 'The numeric place, used for sorting. Leave empty if the result is not a rank.' },
        { name: 'achieved_on', label: 'Date', type: 'date' },
        { name: 'team_name', label: 'Team name', placeholder: 'Byte Brigade' },
        { name: 'batch_id', label: 'Batch', type: 'select', options: [{ value: '', label: 'No batch' }, ...batches.map((b) => ({ value: b.id, label: batchLabel(b) }))] },
        { name: 'summary', label: 'Summary', type: 'textarea', rows: 3, wide: true, hint: 'One or two sentences: what was built or solved.' },
        { name: 'url', label: 'Link', type: 'url', placeholder: 'https://', hint: 'Results page, certificate or write-up.' },
        { name: 'members', label: 'Team members', type: 'multiselect', options: studentOptions, wide: true, hint: 'Hold Ctrl (or Cmd on a Mac) to pick more than one.' },
        { name: 'lead', label: 'Team lead', type: 'select', options: [{ value: '', label: 'No lead' }, ...studentOptions] },
        { name: 'image_path', label: 'Photo (optional)', type: 'image', wide: true },
        { name: 'is_featured', label: 'Featured (shown first)', type: 'checkbox' },
        { name: 'is_published', label: 'Show on the website', type: 'checkbox', default: true },
      ],
      onSubmit: async (v) => {
        if (v.position != null && (!Number.isInteger(v.position) || v.position < 1)) throw new Error('Position must be a whole number from 1 upwards, or empty.');
        const members = [...(v.members || [])];
        if (v.lead && !members.includes(v.lead)) members.push(v.lead);
        // Keep other roles that were set before (for example Captain); only the lead role is managed here
        const keptRole = new Map((row?.members || []).filter((m) => m.role && m.role !== LEAD).map((m) => [m.student_id, m.role]));
        const payload = {
          category: v.category,
          title: v.title,
          organiser: v.organiser,
          result: v.result,
          position: v.position,
          achieved_on: v.achieved_on,
          team_name: v.team_name,
          summary: v.summary,
          url: v.url,
          batch_id: v.batch_id || null,
          image_path: await resolveImage(v.image_path, 'achievements'),
          is_featured: v.is_featured,
          is_published: v.is_published,
        };
        let id = row?.id;
        if (id) {
          const { error } = await supabase.from('achievements').update(payload).eq('id', id);
          if (error) throw new Error(errorMessage(error));
        } else {
          const { data, error } = await supabase.from('achievements').insert(payload).select('id').single();
          if (error) throw new Error(errorMessage(error));
          id = data.id;
        }
        // Upsert the new team first, then delete only the members that were removed: a failed write
        // can leave the old team as it was, but never wipes it
        if (members.length) {
          const up = await supabase
            .from('achievement_members')
            .upsert(
              members.map((sid) => ({ achievement_id: id, student_id: sid, role: sid === v.lead ? LEAD : keptRole.get(sid) || null })),
              { onConflict: 'achievement_id,student_id' },
            );
          if (up.error) throw new Error(errorMessage(up.error));
        }
        const removed = (row?.members || []).map((m) => m.student_id).filter((sid) => !members.includes(sid));
        if (removed.length) {
          const del = await supabase.from('achievement_members').delete().eq('achievement_id', id).in('student_id', removed);
          if (del.error) throw new Error(errorMessage(del.error));
        }
      },
    });
    if (saved) {
      toast(row ? 'Achievement updated' : 'Achievement added');
      load();
    }
  }

  async function remove(row) {
    if (!(await confirmAction(`Delete "${row.title}"? Its team list is deleted too. This can't be undone.`))) return;
    const { error } = await supabase.from('achievements').delete().eq('id', row.id);
    if (error) return toast(errorMessage(error), 'error');
    await removeImage(row.image_path);
    toast(`Deleted "${row.title}"`);
    load();
  }

  load();
}
