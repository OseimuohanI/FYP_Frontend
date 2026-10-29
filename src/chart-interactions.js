/* Inspect chart figures with a pointer, touch, or keyboard; never changes chart data. */
window.PulseCharts = (() => {
  let active = null;
  const clear = () => { active?.close(); active = null; };
  window.addEventListener('resize', clear);
  document.addEventListener('pointerdown', event => {
    if (active && !active.root.contains(event.target)) clear();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') clear(); });
  function tooltipContent(tooltip, point) {
    tooltip.replaceChildren();
    for (const [tag, text, className] of [
      ['span', point.date, 'chart-tooltip-date'],
      ['span', point.label, 'chart-tooltip-label'],
      ['strong', point.value, 'chart-tooltip-value'],
      ['span', point.context, 'chart-tooltip-context'],
      ['span', point.action, 'chart-tooltip-action'],
    ]) {
      if (!text) continue;
      const element = document.createElement(tag); element.className = className; element.textContent = text;
      tooltip.append(element);
    }
    tooltip.hidden = false;
  }
  function position(tooltip, root, x, y) {
    const width = root.clientWidth, height = root.clientHeight;
    tooltip.style.left = Math.max(0, Math.min(width - tooltip.offsetWidth, x - tooltip.offsetWidth / 2)) + 'px';
    const top = y >= height / 2 ? y-tooltip.offsetHeight-14 : y+14;
    tooltip.style.top = Math.max(4, Math.min(height-tooltip.offsetHeight-4, top)) + 'px';
  }
  function bindHistory(root, onSelectWeek) {
    const points = JSON.parse(root.dataset.chartPoints);
    const tooltip = root.querySelector('[data-chart-tooltip]');
    const cursor = root.querySelector('[data-chart-cursor]'), marker = root.querySelector('[data-chart-marker]');
    let index = 0, shown = false, pressStart = null;
    const close = () => { shown = false; tooltip.hidden = true; cursor.setAttribute('hidden', ''); marker.hidden = true; };
    const show = next => {
      index = Math.max(0, Math.min(points.length-1, next));
      const point = points[index];
      if (active?.root !== root) { clear(); active = { root, close }; }
      if (!shown || root.dataset.activePoint !== String(index)) tooltipContent(tooltip, point);
      shown = true; root.dataset.activePoint = String(index);
      cursor.setAttribute('x1', point.x); cursor.setAttribute('x2', point.x); cursor.removeAttribute('hidden');
      marker.hidden = point.y == null;
      marker.style.left = `${point.x/9}%`; marker.style.top = `${(point.y ?? 100)/2}%`;
      root.setAttribute('aria-valuenow', index+1);
      root.setAttribute('aria-valuetext', `${point.date}: ${point.label}, ${point.value}${point.context?', '+point.context:''}`);
      position(tooltip, root, point.x/900*root.clientWidth, (point.y ?? 100)/200*root.clientHeight);
    };
    const fromPointer = event => {
      const rect = root.getBoundingClientRect();
      show(Math.round(((event.clientX-rect.left)/rect.width*900-15)/870*Math.max(1,points.length-1)));
    };
    root.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') fromPointer(event); });
    root.addEventListener('pointerdown', event => { pressStart={x:event.clientX,y:event.clientY}; fromPointer(event); root.focus({preventScroll:true}); });
    root.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && document.activeElement !== root) close(); });
    root.addEventListener('click', event => {
      if (pressStart && Math.hypot(event.clientX-pressStart.x,event.clientY-pressStart.y)>8) return;
      fromPointer(event); onSelectWeek?.(points[index]);
    });
    root.addEventListener('focus', () => show(index));
    root.addEventListener('blur', close);
    root.addEventListener('keydown', event => {
      const keys = {ArrowLeft:index-1, ArrowDown:index-1, ArrowRight:index+1, ArrowUp:index+1, Home:0, End:points.length-1};
      if (event.key in keys) { event.preventDefault(); show(keys[event.key]); }
      else if (event.key === 'Escape') close();
      else if (event.key === 'Enter') { event.preventDefault(); onSelectWeek?.(points[index]); }
    });
  }
  function bindForecasts(root) {
    const tooltip = document.createElement('div');
    tooltip.className = 'chart-tooltip'; tooltip.hidden = true; tooltip.setAttribute('role', 'tooltip');
    tooltip.id = 'forecast-chart-tooltip'; root.append(tooltip);
    let selected = null;
    const close = () => { tooltip.hidden = true; selected?.removeAttribute('aria-describedby'); selected = null; };
    for (const point of root.querySelectorAll('[data-forecast-point]')) {
      const show = () => {
        if (active?.root !== root) { clear(); active = { root, close }; }
        if (selected !== point || tooltip.hidden) {
          selected?.removeAttribute('aria-describedby'); selected = point;
          tooltipContent(tooltip, { date:point.dataset.chartDate, label:point.dataset.chartLabel,
            value:point.dataset.chartValue, context:'Forecast estimate · not an observed result' });
          point.setAttribute('aria-describedby', tooltip.id);
        }
        const bar = point.querySelector('.outlook-bar'), rect = root.getBoundingClientRect(), barRect = bar.getBoundingClientRect();
        position(tooltip, root, barRect.left+barRect.width/2-rect.left, barRect.top-rect.top);
      };
      point.addEventListener('pointerenter', show);
      point.addEventListener('pointerdown', show);
      point.addEventListener('focus', show);
      point.addEventListener('click', show);
      point.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch' && document.activeElement !== point) close(); });
      point.addEventListener('blur', close);
    }
  }
  function bind({onSelectWeek} = {}) {
    clear();
    document.querySelectorAll('[data-history-chart]').forEach(root => bindHistory(root,onSelectWeek));
    document.querySelectorAll('.outlook-bars').forEach(bindForecasts);
  }
  return { bind };
})();
