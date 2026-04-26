import * as PIXI from 'pixi.js';
import '@pixi/events';
import { io, Socket } from 'socket.io-client';
import { Color, WHITE, BLACK, initTemplates, Piece, BoardState, applyMove, validateMove, templates, PieceTemplate, hydrateBoard } from '../../shared/src/logic';

export class GameClient {
    private app: PIXI.Application;
    private socket: Socket;
    private boardContainer: PIXI.Container;
    private piecesContainer: PIXI.Container;
    private uiContainer: PIXI.Container;
    private editorContainer: PIXI.Container;

    private gridGraphics: PIXI.Graphics;

    private roomId: string | null = null;
    private myColor: Color | null = null;
    private turn: Color = WHITE;

    private board: BoardState = new BoardState();
    private pieceSprites: Map<Piece, PIXI.Sprite> = new Map();

    private tileSize = 60;
    private shownScale = 1;
    private boardOffset = { x: 0, y: 0 };

    private isDragging = false;
    private selectedPiece: Piece | null = null;
    private isEditorMode = true;

    constructor() {
        this.app = new PIXI.Application({
            width: window.innerWidth,
            height: window.innerHeight,
            backgroundColor: 0x222222,
            resizeTo: window,
        });
        document.body.appendChild(this.app.view as any);

        this.boardContainer = new PIXI.Container();
        this.piecesContainer = new PIXI.Container();
        this.uiContainer = new PIXI.Container();
        this.editorContainer = new PIXI.Container();

        this.gridGraphics = new PIXI.Graphics();
        this.boardContainer.addChild(this.gridGraphics);

        this.app.stage.addChild(this.boardContainer);
        this.boardContainer.addChild(this.piecesContainer);
        this.app.stage.addChild(this.editorContainer);
        this.app.stage.addChild(this.uiContainer);

        initTemplates();

        this.socket = io('http://localhost:3000');
        this.setupSocket();
        this.setupInteraction();
        this.createEditorUI();
        this.createLobbyUI();

        // Initial setup for editor mode
        this.drawBoard();
    }

    private setupSocket() {
        this.socket.on('connect', () => {
            console.log('Connected to server');
        });

        this.socket.on('gameStart', (data: { board: Piece[], turn: Color }) => {
            console.log('Game started');
            this.isEditorMode = false;
            this.board.pieces = hydrateBoard(data.board);
            this.turn = data.turn;
            this.hideLobbyUI();
            this.editorContainer.visible = false;
            this.initPieceSprites();
        });

        this.socket.on('updateBoard', (data: { board: Piece[], turn: Color, move: any }) => {
            this.board.pieces = hydrateBoard(data.board);
            this.turn = data.turn;
            this.initPieceSprites(); // Re-sync state
        });

        this.socket.on('playerDisconnected', () => {
            alert("Opponent disconnected!");
        });
    }

    private createLobbyUI() {
        const createBtn = new PIXI.Text('Start Game (Create Room)', { fill: 0x00ff00, fontSize: 24 });
        createBtn.position.set(20, 20);
        createBtn.eventMode = 'static';
        createBtn.cursor = 'pointer';
        createBtn.on('pointerdown', () => {
            // Send current board state to initialize room
            this.socket.emit('createRoomCustom', this.board.pieces, (res: any) => {
                this.roomId = res.roomId;
                this.myColor = res.color;
                alert(`Room Created: ${this.roomId}\nWaiting for opponent...`);
            });
        });

        const joinBtn = new PIXI.Text('Join Room', { fill: 0xffffff, fontSize: 24 });
        joinBtn.position.set(20, 60);
        joinBtn.eventMode = 'static';
        joinBtn.cursor = 'pointer';
        joinBtn.on('pointerdown', () => {
            const room = prompt("Enter Room ID:");
            if (room) {
                this.socket.emit('joinRoom', room, (res: any) => {
                    if (res.error) {
                        alert(res.error);
                    } else {
                        this.roomId = res.roomId;
                        this.myColor = res.color;
                        this.board.pieces = hydrateBoard(res.board || []);
                        this.turn = res.turn;
                        this.hideLobbyUI();
                        this.isEditorMode = false;
                        this.editorContainer.visible = false;
                        this.initPieceSprites();
                    }
                });
            }
        });

        this.uiContainer.addChild(createBtn, joinBtn);
    }

    private createEditorUI() {
        const bg = new PIXI.Graphics();
        bg.beginFill(0x111111, 0.8);
        bg.drawRect(0, window.innerHeight - 100, window.innerWidth, 100);
        bg.endFill();
        this.editorContainer.addChild(bg);

        let x = 20;
        const availableTemplates = Object.values(templates);
        for (const template of availableTemplates) {
            const sprite = PIXI.Sprite.from(`images/${template.image}.png`);
            sprite.width = 40;
            sprite.height = 40;
            sprite.x = x;
            sprite.y = window.innerHeight - 70;
            sprite.anchor.set(0.5);

            sprite.eventMode = 'static';
            sprite.cursor = 'pointer';
            sprite.on('pointerdown', () => {
                if (this.isEditorMode) {
                    // Place piece in middle of screen
                    const boardX = Math.round((window.innerWidth/2 - this.boardOffset.x) / (this.tileSize * this.shownScale));
                    const boardY = -Math.round((window.innerHeight/2 - this.boardOffset.y) / (this.tileSize * this.shownScale));
                    this.board.createPiece(boardX, boardY, template);
                    this.initPieceSprites();
                }
            });

            this.editorContainer.addChild(sprite);
            x += 50;
        }

        // Resize handler for editor UI
        window.addEventListener('resize', () => {
           bg.clear();
           bg.beginFill(0x111111, 0.8);
           bg.drawRect(0, window.innerHeight - 100, window.innerWidth, 100);
           bg.endFill();
           let px = 20;
           for(let i=1; i<this.editorContainer.children.length; i++) {
               const child = this.editorContainer.children[i] as PIXI.Sprite;
               child.y = window.innerHeight - 70;
           }
        });
    }

    private hideLobbyUI() {
        this.uiContainer.visible = false;

        const turnText = new PIXI.Text('', { fill: 0xffffff, fontSize: 20 });
        turnText.position.set(20, 20);
        this.app.stage.addChild(turnText);

        this.app.ticker.add(() => {
            turnText.text = `Room: ${this.roomId} | You: ${this.myColor === WHITE ? 'White' : 'Black'} | Turn: ${this.turn === WHITE ? 'White' : 'Black'}`;
        });
    }

    private drawBoard() {
        this.gridGraphics.clear();
        this.gridGraphics.lineStyle(1, 0x444444, 0.5);

        const startX = Math.floor(-this.boardOffset.x / (this.tileSize * this.shownScale)) - 2;
        const startY = Math.floor(-this.boardOffset.y / (this.tileSize * this.shownScale)) - 2;
        const endX = startX + Math.ceil(window.innerWidth / (this.tileSize * this.shownScale)) + 4;
        const endY = startY + Math.ceil(window.innerHeight / (this.tileSize * this.shownScale)) + 4;

        for (let x = startX; x <= endX; x++) {
            for (let y = startY; y <= endY; y++) {
                if ((x + y) % 2 === 0) {
                    this.gridGraphics.beginFill(0x555555);
                    this.gridGraphics.drawRect(
                        this.boardOffset.x + x * this.tileSize * this.shownScale - this.tileSize * this.shownScale / 2,
                        this.boardOffset.y - y * this.tileSize * this.shownScale - this.tileSize * this.shownScale / 2,
                        this.tileSize * this.shownScale,
                        this.tileSize * this.shownScale
                    );
                    this.gridGraphics.endFill();
                }
            }
        }
    }

    private initPieceSprites() {
        // Reuse sprites where possible to avoid memory leak and gc pressure
        const currentPieces = new Set(this.board.pieces);

        // Remove sprites for pieces that no longer exist
        for (const [piece, sprite] of this.pieceSprites.entries()) {
            if (!currentPieces.has(piece)) {
                this.piecesContainer.removeChild(sprite);
                sprite.destroy();
                this.pieceSprites.delete(piece);
            }
        }

        // Add sprites for new pieces
        for (const piece of this.board.pieces) {
            if (!this.pieceSprites.has(piece)) {
                const sprite = PIXI.Sprite.from(`images/${piece.p.image}.png`);
                sprite.anchor.set(0.5);
                sprite.eventMode = 'static';
                sprite.cursor = 'pointer';
                sprite.on('pointerdown', (e: PIXI.FederatedPointerEvent) => this.onPieceDown(piece, e));

                this.piecesContainer.addChild(sprite);
                this.pieceSprites.set(piece, sprite);
            }
        }

        this.updateSpritePositions();
    }

    private updateSpritePositions() {
        for (const piece of this.board.pieces) {
            const sprite = this.pieceSprites.get(piece);
            if (sprite && piece !== this.selectedPiece) {
                sprite.width = this.tileSize * this.shownScale;
                sprite.height = this.tileSize * this.shownScale;
                sprite.x = this.boardOffset.x + piece.x * this.tileSize * this.shownScale;
                sprite.y = this.boardOffset.y - piece.y * this.tileSize * this.shownScale;
            }
        }
    }

    private onPieceDown(piece: Piece, e: PIXI.FederatedPointerEvent) {
        if (!this.isEditorMode) {
            if (this.myColor === null || this.myColor !== this.turn || piece.p.color !== this.myColor) return;
        }

        this.selectedPiece = piece;
        this.isDragging = true;

        const sprite = this.pieceSprites.get(piece);
        if(sprite) {
            this.piecesContainer.addChild(sprite); // Bring to front
        }

        this.app.stage.on('pointermove', this.onDragMove, this);
        this.app.stage.on('pointerup', this.onDragEnd, this);
        this.app.stage.on('pointerupoutside', this.onDragEnd, this);
    }

    private onDragMove(e: PIXI.FederatedPointerEvent) {
        if (!this.isDragging || !this.selectedPiece) return;
        const sprite = this.pieceSprites.get(this.selectedPiece);
        if (sprite) {
            sprite.x = e.global.x;
            sprite.y = e.global.y;
        }
    }

    private onDragEnd(e: PIXI.FederatedPointerEvent) {
        this.app.stage.off('pointermove', this.onDragMove, this);
        this.app.stage.off('pointerup', this.onDragEnd, this);
        this.app.stage.off('pointerupoutside', this.onDragEnd, this);

        if (this.isDragging && this.selectedPiece) {
            const targetX = Math.round((e.global.x - this.boardOffset.x) / (this.tileSize * this.shownScale));
            const targetY = -Math.round((e.global.y - this.boardOffset.y) / (this.tileSize * this.shownScale));

            if (this.isEditorMode) {
                // In editor mode, just move it locally (or delete it if dropped outside visible bounds/UI)
                if (e.global.y > window.innerHeight - 100) {
                    this.board.pieces = this.board.pieces.filter(p => p !== this.selectedPiece);
                    this.initPieceSprites();
                } else {
                    this.selectedPiece.x = targetX;
                    this.selectedPiece.y = targetY;
                    this.updateSpritePositions();
                }
            } else {
                const originalX = this.selectedPiece.x;
                const originalY = this.selectedPiece.y;

                this.socket.emit('makeMove', this.roomId, originalX, originalY, targetX, targetY, (res: any) => {
                    if (res.error) {
                        this.updateSpritePositions(); // Revert visual if rejected
                    }
                });
            }
        }

        this.isDragging = false;
        this.selectedPiece = null;
        this.updateSpritePositions();
    }

    private setupInteraction() {
        this.app.stage.eventMode = 'static';
        this.app.stage.hitArea = new PIXI.Rectangle(0, 0, window.innerWidth, window.innerHeight);

        let panStart = { x: 0, y: 0 };
        let panning = false;

        this.app.stage.on('pointerdown', (e: PIXI.FederatedPointerEvent) => {
            if (this.selectedPiece) return;
            // Prevent panning if clicking UI
            if (e.global.y > window.innerHeight - 100 && this.isEditorMode) return;

            panning = true;
            panStart = { x: e.global.x - this.boardOffset.x, y: e.global.y - this.boardOffset.y };
        });

        this.app.stage.on('pointermove', (e: PIXI.FederatedPointerEvent) => {
            if (panning) {
                this.boardOffset.x = e.global.x - panStart.x;
                this.boardOffset.y = e.global.y - panStart.y;
                // Only draw and update positions, do NOT destroy sprites
                this.drawBoard();
                this.updateSpritePositions();
            }
        });

        this.app.stage.on('pointerup', () => panning = false);
        this.app.stage.on('pointerupoutside', () => panning = false);

        window.addEventListener('wheel', (e) => {
            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            this.shownScale *= zoomFactor;
            this.drawBoard();
            this.updateSpritePositions();
        });

        // Center board initially
        this.boardOffset.x = window.innerWidth / 2;
        this.boardOffset.y = window.innerHeight / 2 + 3 * this.tileSize;
    }
}
