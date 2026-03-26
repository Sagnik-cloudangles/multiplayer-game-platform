export type Coord = {
    x: number;
    y: number;
};
export declare function createBoard(): {
    colors: readonly [{
        readonly id: "red";
        readonly name: "Red";
    }, {
        readonly id: "green";
        readonly name: "Green";
    }, {
        readonly id: "yellow";
        readonly name: "Yellow";
    }, {
        readonly id: "blue";
        readonly name: "Blue";
    }];
    center: Coord;
    isSafeCoord: (_c: Coord) => boolean;
    startCoord: (_color: string) => Coord;
    yardCoord: (_color: string, slot: number) => Coord;
    trackCoord: (_color: string, trackIndex: number) => Coord;
    homeCoord: (_color: string, homeIndex: number) => Coord;
};
//# sourceMappingURL=board.d.ts.map