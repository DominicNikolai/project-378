        "use strict";
        window.onload = function () {

            let canv, ctx; // canvas and context
            let maxx, maxy;
            let dist;
            let nbx, nby, orgx, orgy;
            let grid;
            let dxBez, dyBez; // pre-calculated bezier tangent dx and dy lengths
            let paths;
            let extra = 0.3; // relative to dist, displacement on x and y respect to natural coordinates, to draw curves from
            let theta = 0; // in radians, with respect to a 45 dregrees line, direction of tangents of bezie curves
            let lndir = 0.8; // relative to dist, length of bezier tangents
            let fhue = true;

            /* for animation */
            let events = [];

            // shortcuts for Math.…

            const mrandom = Math.random;
            const mfloor = Math.floor;
            const mround = Math.round;
            const mceil = Math.ceil;
            const mabs = Math.abs;
            const mmin = Math.min;
            const mmax = Math.max;

            const mPI = Math.PI;
            const mPIS2 = Math.PI / 2;
            const m2PI = Math.PI * 2;
            const msin = Math.sin;
            const mcos = Math.cos;
            const matan2 = Math.atan2;

            const mhypot = Math.hypot;
            const msqrt = Math.sqrt;

            const rac3 = msqrt(3);
            const rac3s2 = rac3 / 2;
            const mPIS3 = Math.PI / 3;

            //-----------------------------------------------------------------
            // - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -

            function intAlea(min, max) {
                // random integer number [min..max[ . If no max is provided, [0..min[

                if (typeof max == 'undefined') {
                    max = min; min = 0;
                }
                return mfloor(min + (max - min) * mrandom());
            } // intAlea

            //-----------------------------------------------------------------
            class Vertex {
                // in a hitomezashi, there is exactly one horizontal and one vertical line at each vertex
                // if right == 1, a line starts from this point and goes to its right neighbor
                // if right == 0, a line starts from this point and goes to its left neighbor
                // if bottom == 1, a line starts from this point and goes to its bottom neighbor
                // if bottom == 0, a line starts from this point and goes to its top neighbor

                constructor(kx, ky, right, bottom) {
                    this.kx = kx;
                    this.ky = ky;
                    this.right = right;
                    this.bottom = bottom;
                    //                    this.orient = right ? (bottom ? 0 : 3) : (bottom ? 1 : 2); // 0 for NW corner, 1:NE, 2: SE, 3: SW
                }
                draw() { // very basic, just to check it's working
                    ctx.beginPath();
                    ctx.strokeStyle = "#ff0";
                    ctx.lineWidth = 2;
                    if (this.right) {
                        ctx.moveTo(orgx + this.kx * dist, orgy + this.ky * dist);
                        ctx.lineTo(orgx + (this.kx + 1) * dist, orgy + this.ky * dist);
                    }
                    if (this.bottom) {
                        ctx.moveTo(orgx + this.kx * dist, orgy + this.ky * dist);
                        ctx.lineTo(orgx + this.kx * dist, orgy + (this.ky + 1) * dist);
                    }
                    ctx.stroke();
                } // draw

                setDrawingCoords() {
                    this.drawx = orgx + (this.kx + (this.right ? - extra : extra)) * dist;
                    this.drawy = orgy + (this.ky + (this.bottom ? - extra : extra)) * dist;
                    this.p1x = this.drawx + (this.right ? dxBez : -dxBez);
                    this.p1y = this.drawy + (this.bottom ? dyBez : -dyBez);
                    this.p2x = this.drawx + (this.right ? dyBez : -dyBez);
                    this.p2y = this.drawy + (this.bottom ? dxBez : -dxBez);
                }

            } // Vertex

            //-----------------------------------------------------------------
            function detectPaths() {

                let paths = [];

                // first, open paths: start on an edge, without perpendicular line
                // top edge
                for (let kx = 0; kx < nbx; ++kx) {
                    if (!grid[0][kx].bottom) followPath(grid[0][kx], (grid[0][kx].right ? 1 : 3));
                }
                // right edge
                for (let ky = 1; ky < nby; ++ky) {
                    if (grid[ky][nbx - 1].right) followPath(grid[ky][nbx - 1], (grid[ky][nbx - 1].bottom ? 2 : 0));
                }

                // bottom edge
                for (let kx = nbx - 2; kx >= 0; --kx) {
                    if (grid[nby - 1][kx].bottom) followPath(grid[nby - 1][kx], (grid[nby - 1][kx].right ? 1 : 3));
                }

                // left edge
                for (let ky = nby - 2; ky > 0; --ky) {
                    if (!grid[ky][0].right) followPath(grid[ky][0], (grid[ky][0].bottom ? 2 : 0));
                }

                // inside (closed paths)
                for (let ky = 1; ky < nby - 1; ++ky) {
                    for (let kx = 1; kx < nbx - 1; ++kx) {
                        followPath(grid[ky][kx], (grid[ky][kx].bottom ? 2 : 0));
                    }
                }

                return paths;

                function followPath(vertex, direction) {
                    // direction : 0 for N, 1 for E, 2 for S and 3 for W
                    if (vertex.used) return; // already did it !
                    vertex.used = true;
                    if (vertex.ky == 0 && direction == 0 ||
                        vertex.kx == nbx - 1 && direction == 1 ||
                        vertex.ky == nby - 1 && direction == 2 ||
                        vertex.kx == 0 && direction == 3) return; // exiting playground on entry, ignore this path
                    let startV = vertex;
                    let dir = direction;
                    let path = [{ vertex, dir }]; // 1st point of path
                    paths.push(path);
                    while (true) {
                        vertex = grid[vertex.ky + [-1, 0, 1, 0][dir]][vertex.kx + [0, 1, 0, -1][dir]];
                        if (vertex == startV) {
                            path.closed = true;
                            return;
                        }

                        vertex.used = true;
                        // try perpendicular direction
                        if (dir & 1) { // was going horizontally, go vertically
                            dir = vertex.bottom ? 2 : 0;
                        } else { // was going vertically, go horizontally
                            dir = vertex.right ? 1 : 3;
                        }
                        path.push({ vertex, dir });
                        if (vertex.ky == 0 && dir == 0 ||
                            vertex.kx == nbx - 1 && dir == 1 ||
                            vertex.ky == nby - 1 && dir == 2 ||
                            vertex.kx == 0 && dir == 3) { // exiting playground on entry, end of this open path
                            path.closed = false;
                            return;
                        }
                    } // while true
                } // followPath
            } // detectPaths


            //-----------------------------------------------------------------
            function drawPath2(path) {

                ctx.beginPath();
                path.forEach((p, k) => {
                    p.vertex.setDrawingCoords();
                }),
                    path.forEach((p, k) => {
                        let nextp = path[(k + 1) % path.length];
                        if (k == 0) ctx.moveTo(p.vertex.drawx, p.vertex.drawy);
                        if (!path.closed && k + 1 == path.length) return; // finished
                        if (p.dir & 1) // moving horizontally
                            ctx.bezierCurveTo(p.vertex.p1x, p.vertex.p1y, nextp.vertex.p1x, nextp.vertex.p1y, nextp.vertex.drawx, nextp.vertex.drawy);
                        else // moving vertically
                            ctx.bezierCurveTo(p.vertex.p2x, p.vertex.p2y, nextp.vertex.p2x, nextp.vertex.p2y, nextp.vertex.drawx, nextp.vertex.drawy);
                    });
                if (path.closed) ctx.closePath();

                ctx.strokeStyle = `hsl(${path.hue},100%, 50%)`;
                ctx.lineWidth = 3;
                ctx.stroke();

            }

            //-----------------------------------------------------------------

            let animate;
            { // scope for animate
                let animState = 0;
                let alpha = 0;
                let tstart;

                animate = function (tStamp) {
                    let event = events.shift();
                    requestAnimationFrame(animate)
                    if (event) {
                        switch (event.event) {
                            case 'reset':
                                animState = 0;
                                break;
                        } // switch (event)
                    } // if (event)

                    switch (animState) {
                        case 0:
                            if (startOver()) ++animState;
                            tstart = performance.now();
                            break;
                        case 1:
                            alpha = mcos((performance.now() - tstart) / 1000) / 2 + 0.5
                            // for Bézier curves
                            extra = 0.40 * (1 - alpha) + 0.0 * alpha; // relative to dist, displacement on x and y respect to natural coordinates, to draw curves from
                            theta = 0.1 * (1 - alpha) + mPI / 4 * alpha;; // in radians, with respect to a 45 dregrees line, direction of tangents of bezie curves
                            lndir = 1.2 * (1 - alpha) + 0.2 * alpha;; // relative to dist, length of bezier tangents
                            dxBez = dist * lndir * mcos(mPI / 4 - theta);
                            dyBez = dist * lndir * msin(mPI / 4 - theta);
                            ctx.fillStyle = "#000";
                            ctx.fillRect(0, 0, maxx, maxy);
                            paths.forEach(drawPath2);
                            if (alpha < 0.01) ++animState;

                            break;

                        case 2:
                            tstart = performance.now();
                            ++animState;
                        case 3:
                            if (performance.now() - tstart > 5000) events.push({ event: "reset" }); // new drawing


                    } // switch (animState)

                } // animate

            } // scope for animate

            //-----------------------------------------------------------------
            function startOver() {
                // canvas dimensions

                maxx = window.innerWidth;
                maxy = window.innerHeight;

                let orgLeft = mmax(((window.innerWidth) - maxx) / 2, 0);
                let orgTop = mmax(((window.innerHeight) - maxy) / 2, 0);

                canv.style.left = orgLeft + 'px';
                canv.style.top = orgTop + 'px';

                if (maxx != canv.width) canv.width = maxx;
                if (maxy != canv.height) canv.height = maxy;
                canv.width = maxx;
                canv.height = maxy;

                dist = msqrt(maxx * maxy / intAlea(400, 800));

                nbx = mceil(maxx / dist) + 1;
                nby = mceil(maxy / dist) + 1;

                nbx -= 0;
                nby -= 0;

                orgx = (maxx - dist * (nbx - 1)) / 2;
                orgy = (maxy - dist * (nby - 1)) / 2;

                ctx.strokeStyle = '#ff0';
                ctx.lineWidth = 1.5;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                grid = [];

                const py = new Array(nby + 1).fill(0).map(() => intAlea(2));
                const px = new Array(nbx + 1).fill(0).map(() => intAlea(2));

                for (let ky = 0; ky < nby; ++ky) {
                    grid[ky] = [];
                    for (let kx = 0; kx < nbx; ++kx) {
                        grid[ky][kx] = new Vertex(kx, ky, ((kx + py[ky]) % 2), (((ky + px[kx]) % 2)));
                    } // for kx
                } // for ky
                /*
                                for (let ky = 0; ky < nby; ++ky) {
                                    for (let kx = 0; kx < nbx; ++kx) {
                                        let vert = grid[ky][kx];
                                        vert.draw();
                                    } // for kx
                                } // for kx
                */
                paths = detectPaths();

                let chue = intAlea(360);
                fhue = ! fhue; // alternate random / fixed hue
                paths.forEach(path => path.hue = fhue ? intAlea(360) : chue);
                return true;
            } // startOver

            //-----------------------------------------------------------------
            // beginning of execution

            {
                canv = document.createElement('canvas');
                canv.style.position = "absolute";
                document.body.appendChild(canv);
                ctx = canv.getContext('2d');
            } // canvas creation

            document.body.addEventListener('click', () => { events.push({ event: "reset" }) });
            events.push({ event: 'reset' });
            requestAnimationFrame(animate)
        } // window.onload
