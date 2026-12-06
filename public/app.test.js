// vitest testit

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';

const html = fs.readFileSync(path.resolve(__dirname, './index.html'), 'utf8');
const $ = (sel) => document.querySelector(sel);

function submitTask({ topic = '', priority = 'medium', status = 'todo', description = '' } = {}) {
  document.getElementById('topic').value = topic;
  document.getElementById('priority').value = priority;
  document.getElementById('status').value = status;
  document.getElementById('description').value = description;
  document.getElementById('task-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  window.scrollTo = vi.fn();
  document.documentElement.innerHTML = html;
  await import('./app.js');
});


it('lomakkeen kentät nollautuvat ja palautuvat oletusarvoihin Reset-napista', () => {
  const topicInput = document.getElementById('topic');
  const prioritySelect = document.getElementById('priority');
  const statusSelect = document.getElementById('status');
  const descriptionInput = document.getElementById('description'); 
  

  // Täytetään lomakkeen kentät
  topicInput.value = 'Testi';
  prioritySelect.value = 'high';
  statusSelect.value = 'done';
  descriptionInput.value = 'Kuvaus';

  // Klikataan reset-nappia
  document.getElementById('reset-btn').click();  

  // Tarkistetaan, että kentät nollautuivat ja palautuivat oletusarvoihin
  expect(topicInput.value).toBe('');
  expect(prioritySelect.value).toBe('medium');
  expect(statusSelect.value).toBe('todo');
  expect(descriptionInput.value).toBe('');
});




it('tehtävän tallennus tallentaa tehtävän listaan', () => {
  submitTask({ 
    topic: 'Tee tehtävä', 
    priority: 'high', 
    status: 'in-progress', 
    description: 'Tee keskeneräiset tehtävät' });

  const saved = JSON.parse(localStorage.getItem('todo_tasks_v1'));
  expect(saved).toHaveLength(1);
  expect(saved[0].topic).toBe('Tee tehtävä');
  expect(saved[0].priority).toBe('high');
  expect(saved[0].status).toBe('in-progress');
  expect(saved[0].description).toBe('Tee keskeneräiset tehtävät');

  const taskItem = document.querySelector('#task-list .task');
  expect(taskItem).not.toBeNull();
  expect(taskItem.textContent).toContain('Tee tehtävä');
  expect(taskItem.textContent).toContain('High');
  expect(taskItem.textContent).toContain('Tee keskeneräiset tehtävät');
});



it ('tyhjän tehtävän tallennus estetään', () => {

  const form = document.getElementById('task-form');
  const topicInput = document.getElementById('topic');

  topicInput.value = '';
  submitTask({ topic: '' });
  expect(localStorage.getItem('todo_tasks_v1')).toBeNull();
  expect(document.querySelectorAll('#task-list li')).toHaveLength(0);
});

it('estää pelkkiä välilyöntejä sisältävän tehtävän tallentamisen', () => {
  const topicInput = document.getElementById('topic');
  topicInput.value = '    ';
  submitTask({ topic: '    ' });
  expect(localStorage.getItem('todo_tasks_v1')).toBeNull();
  expect(document.querySelectorAll('#task-list li')).toHaveLength(0);
});



it ('estää HTML- ja skriptikoodin suorittamisen syötteessä', () => {
  const xss = '<script>alert(1)</script><img src=x onerror=alert(1)>';
  submitTask({ topic: xss });

  document.querySelectorAll('#task-list .task').forEach(taskItem => {
    expect(taskItem.querySelector('script')).toBeNull();
    expect(taskItem.querySelector('img')).toBeNull();
  });
  expect(window.xssExecuted).toBeUndefined();
  expect(document.querySelector('.title').textContent).toBe(xss);
});


it('estää XSS-hyökkäyksen syötteessä', () => {
  const xssTopic = '<script>window.xssExecuted = true;</script>';
  const xssDesc = '<img src=x onerror="window.xssExecuted = true;">'; 

  afterEach(() => {
    delete window.xssExecuted;
  });

  document.getElementById('topic').value = xssTopic;
  document.getElementById('description').value = xssDesc;

  const form = document.getElementById('task-form');
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

  const taskItem = document.querySelector('#task-list .task');

  expect(taskItem.querySelector('script')).toBeNull();
  expect(taskItem.querySelector('img')).toBeNull();
  expect(window.xssExecuted).toBeUndefined();

  expect(document.querySelector('.title').textContent).toBe(xssTopic);
  expect(document.querySelector('.desc').textContent).toBe(xssDesc);
});




it ('tyhjän lista on näkyvissä, kun tehtäviä ei ole', () => {
  expect(document.querySelectorAll('#task-list .task')).toHaveLength(0);
  expect(document.getElementById('empty-state').style.display).toBe('block');
});



it('muokattavan tehtävän tiedot latautuvat lomakkeelle ja tallennus päivittää saman tehtävän', async () => {
  const topicInput = document.getElementById('topic');
  const prioritySelect = document.getElementById('priority');
  const statusSelect = document.getElementById('status');
  const descInput = document.getElementById('description');  

  topicInput.value = 'Alkuperäinen otsikko';
  prioritySelect.value = 'low';
  statusSelect.value = 'todo';
  descInput.value = 'Alkuperäinen kuvaus';
  document.getElementById('task-form').dispatchEvent(new Event('submit'));

  const alkuperainenTask = document.querySelector('#task-list .task');
  expect(alkuperainenTask).not.toBeNull();

  // Klikataan tehtävän Edit-nappia ja varmistetaan tietojen latautuminen lomakkeelle
  document.getElementById('task-list').querySelector('[data-action="edit"]').click();

  expect(document.getElementById('form-title').textContent).toBe('Edit Task');
  expect(document.getElementById('task-id').value).toBe(alkuperainenTask.dataset.id);
  expect(topicInput.value).toBe('Alkuperäinen otsikko');
  expect(prioritySelect.value).toBe('low');
  expect(statusSelect.value).toBe('todo');
  expect(descInput.value).toBe('Alkuperäinen kuvaus');
  expect(document.getElementById('save-btn').textContent).toBe('Update Task');

  // Muutetaan tietoja ja tallennetaan lomake
  topicInput.value = 'Päivitetty otsikko';
  prioritySelect.value = 'high';
  document.getElementById('task-form').dispatchEvent(new Event('submit'));

  // Varmistetaan, että localStorage sisältää vain yhden tehtävän ja sen tiedot on päivitetty
  const saved = JSON.parse(localStorage.getItem('todo_tasks_v1'));
  expect(saved).toHaveLength(1);
  expect(saved[0].topic).toBe('Päivitetty otsikko');
  expect(saved[0].priority).toBe('high');
});


it('tehtävän voi poistaa hyväksymällä vahvistusdialogin', () => {
  submitTask({ topic: 'Poistettava' });

  window.confirm = vi.fn(() => false);
  document.querySelector('[data-action="delete"]').click();
  expect(document.querySelectorAll('#task-list li')).toHaveLength(1);

  window.confirm = vi.fn(() => true);
  document.querySelector('[data-action="delete"]').click();
  expect(document.querySelectorAll('#task-list li')).toHaveLength(0);
});













