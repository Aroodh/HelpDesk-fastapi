from collections import defaultdict

from fastapi import WebSocket

class ConnectionManager:

    def __init__(self):

        # Each ticket has its own group of connections
        self.active_connections = defaultdict(set)

    async def connect(
        self,
        websocket: WebSocket,
        ticket_id: int
    ):

        await websocket.accept()

        self.active_connections[ticket_id].add(websocket)

    def disconnect(
        self,
        websocket: WebSocket,
        ticket_id: int
    ):

        self.active_connections[ticket_id].discard(websocket)

        if not self.active_connections[ticket_id]:
            self.active_connections.pop(ticket_id, None)

    async def broadcast(
        self,
        ticket_id: int,
        message: dict
    ):

        connections = list(
            self.active_connections.get(ticket_id, set())
        )

        for connection in connections:

            try:

                await connection.send_json(message)

            except Exception:

                self.disconnect(connection, ticket_id)

manager = ConnectionManager()