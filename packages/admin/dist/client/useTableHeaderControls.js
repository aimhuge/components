"use client";
import { useEffect, useRef } from "react";
import { colId } from "./columnLayout.js";
/**
 * Header interactions on the `<AdminTablePage>` table inside `[data-resource=<resource>]`, which owns the markup:
 * - the first `layout.frozenVisible` columns stay pinned while the table scrolls sideways;
 * - drag a header onto another to move the column there;
 * - drag the grip on the pinned edge sideways to pin more or fewer columns.
 * - right-click a header: `onMenu` (the grid's `<HeaderMenu>`).
 * It sets styles and listeners on the rendered cells and re-applies when rows or widths change. Needs `admin.css`.
 */
export function useTableHeaderControls(resource, layout, onMenu) {
    const menuRef = useRef(onMenu);
    useEffect(() => { menuRef.current = onMenu; });
    const latest = useRef(layout);
    useEffect(() => { latest.current = layout; });
    const visibleIds = layout.visible.map(colId).join(",");
    const count = layout.frozenVisible;
    useEffect(() => {
        const root = document.querySelector(`[data-resource="${resource}"]`);
        if (!root)
            return;
        const ids = visibleIds.split(",");
        let frame = 0;
        let dragFrom = null;
        const heads = () => [...root.querySelectorAll("thead th")];
        const apply = () => {
            const table = root.querySelector("table");
            if (!table)
                return;
            const ths = heads();
            const lefts = [];
            let x = 0;
            for (let i = 0; i < Math.min(count, ths.length); i++) {
                lefts.push(x);
                x += ths[i].getBoundingClientRect().width;
            }
            for (const row of table.querySelectorAll("tr")) {
                [...row.children].forEach((cell, i) => {
                    const el = cell;
                    const on = i < lefts.length;
                    el.style.position = on ? "sticky" : (el.tagName === "TH" ? "relative" : "");
                    el.style.left = on ? `${lefts[i]}px` : "";
                    el.style.zIndex = on ? (el.tagName === "TH" ? "3" : "2") : "";
                    el.toggleAttribute("data-frozen-edge", on && i === lefts.length - 1);
                });
            }
            ths.forEach((th, i) => {
                th.draggable = true;
                th.dataset.col = ids[i] ?? "";
                if (!th.dataset.titled) {
                    th.dataset.titled = "1";
                    th.title = th.title ? `${th.title}\n\nDrag to move · right-click for more` : "Drag to move · right-click for more";
                }
                th.querySelector("[data-freeze-grip]")?.remove();
            });
            // the grip sits on the right edge of the last pinned header, or the left edge of the first when none are
            const host = ths[Math.max(count - 1, 0)];
            if (host) {
                const grip = document.createElement("span");
                grip.dataset.freezeGrip = count ? "right" : "left";
                grip.title = "Drag sideways to pin more or fewer columns";
                host.appendChild(grip);
            }
        };
        // a timer, not requestAnimationFrame: frames pause in background tabs and the pins would never apply
        const schedule = () => { clearTimeout(frame); frame = window.setTimeout(apply, 16); };
        // column drag (native drag and drop on the headers)
        const thOf = (e) => e.target.closest?.("thead th");
        const onDragStart = (e) => {
            const th = thOf(e);
            if (!th || e.target.closest("[data-freeze-grip]"))
                return;
            dragFrom = th.dataset.col ?? null;
            e.dataTransfer?.setData("text/plain", dragFrom ?? "");
            if (e.dataTransfer)
                e.dataTransfer.effectAllowed = "move";
            th.setAttribute("data-col-dragging", "");
        };
        const onDragOver = (e) => {
            const th = thOf(e);
            if (!dragFrom || !th)
                return;
            e.preventDefault();
            heads().forEach((h) => h.toggleAttribute("data-col-over", h === th && th.dataset.col !== dragFrom));
        };
        const onDrop = (e) => {
            const th = thOf(e);
            if (!dragFrom || !th?.dataset.col || th.dataset.col === dragFrom)
                return;
            e.preventDefault();
            const l = latest.current;
            l.move(dragFrom, l.ordered.map(colId).indexOf(th.dataset.col));
        };
        const onDragEnd = () => {
            dragFrom = null;
            heads().forEach((h) => { h.removeAttribute("data-col-over"); h.removeAttribute("data-col-dragging"); });
        };
        // freeze grip (pointer drag): pinned = the headers whose middle is left of the pointer
        const onPointerDown = (e) => {
            const grip = e.target.closest?.("[data-freeze-grip]");
            if (!grip)
                return;
            e.preventDefault();
            e.stopPropagation();
            grip.setPointerCapture(e.pointerId);
            const line = document.createElement("div");
            line.dataset.freezeLine = "";
            root.appendChild(line);
            const at = (clientX) => heads().filter((h) => { const r = h.getBoundingClientRect(); return r.left + r.width / 2 < clientX; }).length;
            const place = (clientX) => {
                const ths = heads();
                const n = at(clientX);
                const box = root.getBoundingClientRect();
                const edge = n === 0 ? ths[0].getBoundingClientRect().left : ths[n - 1].getBoundingClientRect().right;
                line.style.left = `${edge - box.left}px`;
                line.dataset.n = String(n);
            };
            place(e.clientX);
            const move = (ev) => place(ev.clientX);
            const up = () => {
                grip.removeEventListener("pointermove", move);
                latest.current.setFrozenVisible(Number(line.dataset.n));
                line.remove();
            };
            grip.addEventListener("pointermove", move);
            grip.addEventListener("pointerup", up, { once: true });
            grip.addEventListener("pointercancel", () => { grip.removeEventListener("pointermove", move); line.remove(); }, { once: true });
        };
        // a click on the grip must not sort the column
        const onClick = (e) => { if (e.target.closest?.("[data-freeze-grip]")) {
            e.preventDefault();
            e.stopPropagation();
        } };
        // right-click a header: the caller's column menu
        const onContext = (e) => {
            const th = thOf(e);
            if (!th?.dataset.col || !menuRef.current)
                return;
            e.preventDefault();
            menuRef.current({ id: th.dataset.col, x: e.clientX, y: e.clientY });
        };
        root.addEventListener("contextmenu", onContext);
        root.addEventListener("dragstart", onDragStart);
        root.addEventListener("dragover", onDragOver);
        root.addEventListener("drop", onDrop);
        root.addEventListener("dragend", onDragEnd);
        root.addEventListener("pointerdown", onPointerDown, true);
        root.addEventListener("click", onClick, true);
        schedule();
        const resize = new ResizeObserver(schedule);
        const table = root.querySelector("table");
        if (table)
            resize.observe(table);
        // rows re-render on paging, sorting and filtering; ignore our own grip so it doesn't loop
        const mutate = new MutationObserver((list) => {
            if (list.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => !(n instanceof HTMLElement && (n.dataset.freezeGrip || n.dataset.freezeLine !== undefined)))))
                schedule();
        });
        mutate.observe(root, { childList: true, subtree: true });
        return () => {
            clearTimeout(frame);
            resize.disconnect();
            mutate.disconnect();
            root.removeEventListener("contextmenu", onContext);
            root.removeEventListener("dragstart", onDragStart);
            root.removeEventListener("dragover", onDragOver);
            root.removeEventListener("drop", onDrop);
            root.removeEventListener("dragend", onDragEnd);
            root.removeEventListener("pointerdown", onPointerDown, true);
            root.removeEventListener("click", onClick, true);
        };
    }, [resource, count, visibleIds]);
}
