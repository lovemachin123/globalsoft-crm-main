"use client";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

export interface KanbanColumn<T> {
  id: string;
  title: string;
  items: T[];
  color?: string;
}

interface KanbanBoardProps<T> {
  columns: KanbanColumn<T>[];
  onDragEnd: (result: DropResult) => void;
  renderCard: (item: T, index: number) => ReactNode;
  getItemId: (item: T) => string;
  className?: string;
}

export function KanbanBoard<T>({ columns, onDragEnd, renderCard, getItemId, className }: KanbanBoardProps<T>) {
  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className={cn("flex gap-4 overflow-x-auto pb-4", className)}>
        {columns.map((col) => (
          <div key={col.id} className="flex-shrink-0 w-72">
            <div className="flex items-center gap-2 mb-3 px-1">
              {col.color && <div className="w-3 h-3 rounded-full" style={{ backgroundColor: col.color }} />}
              <h3 className="font-semibold text-sm text-gray-700 dark:text-gray-300">{col.title}</h3>
              <span className="ml-auto text-xs bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-full">
                {col.items.length}
              </span>
            </div>
            <Droppable droppableId={col.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={cn(
                    "min-h-[200px] rounded-lg p-2 space-y-2 transition-colors",
                    snapshot.isDraggingOver
                      ? "bg-blue-50 dark:bg-blue-900/20"
                      : "bg-gray-50 dark:bg-gray-900/30"
                  )}
                >
                  {col.items.map((item, index) => (
                    <Draggable key={getItemId(item)} draggableId={getItemId(item)} index={index}>
                      {(prov, snap) => (
                        <div
                          ref={prov.innerRef}
                          {...prov.draggableProps}
                          {...prov.dragHandleProps}
                          className={cn(snap.isDragging && "opacity-90")}
                        >
                          {renderCard(item, index)}
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </div>
        ))}
      </div>
    </DragDropContext>
  );
}
