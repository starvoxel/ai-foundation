# Diagram layout fixtures

Output of `aif diagrams fix` on `source.md`, to check on GitHub. `long-title-narrow-box` is the expected unfixable case.

## alt-else

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-216px,15px)}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-191px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=63a0b5adbe11
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt file exists
    Page->>Host: open it
    Host->>Disk: read bytes
  else file is missing
    Host-->>Page: not found
  end
```

## opt

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-116px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=b5304ecffe1a
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: save
  opt backup is due
    Host->>Disk: copy old file
  end
```

## loop

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-216px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=cadc0d375423
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop every five minutes
    Page->>Host: autosave
    Host->>Disk: write
  end
```

## break

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-116px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=5b1ac2232123
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: open
  break lock is held
    Host-->>Page: refused
  end
  Host->>Disk: read
```

## par

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan,g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-216px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(4){transform:translate(-191px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(6){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=fae4bfb215ff
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  par log the event
    Page->>Host: log
  and write the file
    Host->>Disk: write
  and refresh the screen
    Host-->>Page: progress
  end
```

## critical

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan,g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-116px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(4){transform:translate(-91px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(6){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=d2f700279e96
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  critical take the lock
    Page->>Host: acquire
  option lock is stale
    Host-->>Page: ask to take over
  option disk is read-only
    Host-->>Page: fail
  end
```

## three-level-nesting

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan,g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan{text-anchor:start!important}text.messageText:nth-of-type(2){transform:translate(1px,0px)}g:nth-of-type(8) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4),g:nth-of-type(9) .labelBox,g:nth-of-type(9) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-116px,15px)}g:nth-of-type(9) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2){transform:translate(-221px,15px)}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-196px,0px)}g:nth-of-type(10) .labelText{transform:translate(0px,-10px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(9) line:nth-of-type(1){transform:scaleX(1.0046)}g:nth-of-type(9) line:nth-of-type(3){transform:scaleX(1.0046)}g:nth-of-type(9) line:nth-of-type(5){transform:scaleX(1.0046)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=b35d0db91eb4
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop every queued save
    alt model changed
      Page->>Host: encode
      opt file is large
        Host->>Disk: write in batches
      end
    else nothing changed
      Host-->>Page: skipped
    end
  end
```

## siblings

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan,g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan,g:nth-of-type(11) text:nth-of-type(2),g:nth-of-type(11) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText,g:nth-of-type(9) .labelText,g:nth-of-type(10) .labelText,g:nth-of-type(11) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4),g:nth-of-type(9) .labelBox,g:nth-of-type(9) line:nth-of-type(4),g:nth-of-type(10) .labelBox,g:nth-of-type(10) line:nth-of-type(4),g:nth-of-type(11) .labelBox,g:nth-of-type(11) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(11) text:nth-of-type(2){transform:translate(-116px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(9) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(9) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(10) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(10) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(11) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(11) line:nth-of-type(3){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=d6fd59d0fda9
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  opt first
    Page->>Host: one
  end
  opt second
    Host->>Disk: two
  end
  opt third
    Page->>Host: three
  end
  loop fourth
    Host->>Disk: four
  end
```

## box-on-the-right

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-116px,15px)}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-91px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=b6090100f3b8
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: ask
  alt disk has room
    Host->>Disk: write
  else disk is full
    Disk-->>Host: error
  end
```

## long-titles

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan,g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan,g:nth-of-type(8) text:nth-of-type(5),g:nth-of-type(8) text:nth-of-type(5) tspan,g:nth-of-type(8) text:nth-of-type(6),g:nth-of-type(8) text:nth-of-type(6) tspan,g:nth-of-type(8) text:nth-of-type(7),g:nth-of-type(8) text:nth-of-type(7) tspan{text-anchor:start!important}text.messageText:nth-of-type(1){transform:translate(1px,0px)}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(4){transform:translate(-216px,15px)}g:nth-of-type(8) text:nth-of-type(5),g:nth-of-type(8) text:nth-of-type(6),g:nth-of-type(8) text:nth-of-type(7){transform:translate(-191px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=29f4e770effc
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the file changed on<br/>disk since the last time<br/>the page read it
    Page->>Host: warn
  else the file is exactly as it<br/>was when the page last<br/>read it
    Host->>Disk: write
  end
```

## long-title-narrow-box

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  opt only when the person has asked for a manual save from the menu
    Page->>Page: mark it
  end
```

## title-with-br

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan,g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan,g:nth-of-type(8) text:nth-of-type(5),g:nth-of-type(8) text:nth-of-type(5) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(3){transform:translate(-216px,15px)}g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(5){transform:translate(-191px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0047)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=2980a3ea196e
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt save succeeded<br/>and backup rotated
    Page->>Host: done
  else save failed<br/>keep the old file
    Host->>Disk: restore
  end
```

## untitled

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4),g:nth-of-type(9) .labelBox,g:nth-of-type(9) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2){transform:translate(-127px,15px)}g:nth-of-type(9) .labelText{transform:translate(-2px,-10px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0090)}g:nth-of-type(9) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(9) line:nth-of-type(3){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=86f9df40babc
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt
    Page->>Host: one
  else
    Page->>Host: two
  end
  loop
    Host->>Disk: three
  end
```

## two-parts

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(6) text:nth-of-type(2),g:nth-of-type(6) text:nth-of-type(2) tspan,g:nth-of-type(6) text:nth-of-type(3),g:nth-of-type(6) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(6) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(6) .labelBox,g:nth-of-type(6) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(6) text:nth-of-type(2){transform:translate(-116px,15px)}g:nth-of-type(6) text:nth-of-type(3){transform:translate(-91px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(6) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(6) line:nth-of-type(3){transform:scaleX(1.0090)}g:nth-of-type(6) line:nth-of-type(5){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=9af41a622155
sequenceDiagram
  participant Page
  participant Host
  alt yes
    Page->>Host: go
  else no
    Host-->>Page: stop
  end
```

## six-parts

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(14) text:nth-of-type(2),g:nth-of-type(14) text:nth-of-type(2) tspan,g:nth-of-type(15) text:nth-of-type(2),g:nth-of-type(15) text:nth-of-type(2) tspan,g:nth-of-type(15) text:nth-of-type(3),g:nth-of-type(15) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(14) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(14) .labelBox,g:nth-of-type(14) line:nth-of-type(4),g:nth-of-type(15) .labelBox,g:nth-of-type(15) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(14) text:nth-of-type(2){transform:translate(-216px,15px)}g:nth-of-type(15) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(15) text:nth-of-type(2){transform:translate(-521px,15px)}g:nth-of-type(15) text:nth-of-type(3){transform:translate(-496px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(14) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(14) line:nth-of-type(3){transform:scaleX(1.0047)}g:nth-of-type(15) line:nth-of-type(1){transform:scaleX(1.0019)}g:nth-of-type(15) line:nth-of-type(3){transform:scaleX(1.0019)}g:nth-of-type(15) line:nth-of-type(5){transform:scaleX(1.0019)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=e2a79044cf92
sequenceDiagram
  participant User
  participant Page
  participant Host
  participant Disk
  participant Backup
  participant Log
  User->>Page: click save
  alt online
    Page->>Host: save
    Host->>Disk: write
    loop each backup
      Disk->>Backup: copy
      Backup->>Log: record
    end
  else offline
    Page-->>User: try later
  end
```

## note-first

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan,g:nth-of-type(9) text:nth-of-type(4),g:nth-of-type(9) text:nth-of-type(4) tspan{text-anchor:start!important}text.messageText:nth-of-type(2){transform:translate(25px,0px)}g:nth-of-type(9) .labelText{transform:translate(0px,-9px)}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-141px,15px)}g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(4){transform:translate(-116px,0px)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=ac56b5a6a4bb
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt first thing is a note
    Note over Page,Host: nothing is sent yet
    Page->>Host: now send
  else first thing is a self message
    Host->>Host: check
  end
```

## self-message-first

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}text.messageText:nth-of-type(1){transform:translate(64px,0px)}g:nth-of-type(8) .labelText{transform:translate(71px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(71px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-79px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(0.7593)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(0.7593)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=78ad17c3fe87
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop until done
    Page->>Page: count what is left
    Page->>Host: next batch
  end
```

## long-messages

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}text.messageText:nth-of-type(1),text.messageText:nth-of-type(4),text.messageText:nth-of-type(5),text.messageText:nth-of-type(6){transform:translate(-1px,0px)}g:nth-of-type(8) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-338px,15px)}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-313px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0030)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0030)}g:nth-of-type(8) line:nth-of-type(5){transform:scaleX(1.0030)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=21817b1cbe78
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the usual path
    Page->>Host: send every transaction in batches of five<br/>hundred rows
    Host->>Disk: write a temporary file, flush it, then<br/>rename it over the target
  else the other path
    Host-->>Page: a typed failure with a plain message and no<br/>file content
  end
```

## autonumber-activation

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan,g:nth-of-type(10) text:nth-of-type(3),g:nth-of-type(10) text:nth-of-type(3) tspan{text-anchor:start!important}text.messageText:nth-of-type(1),text.messageText:nth-of-type(3){transform:translate(3px,0px)}g:nth-of-type(10) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(10) .labelBox,g:nth-of-type(10) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(10) text:nth-of-type(2){transform:translate(-218px,15px)}g:nth-of-type(10) text:nth-of-type(3){transform:translate(-193px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(10) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(10) line:nth-of-type(3){transform:scaleX(1.0047)}g:nth-of-type(10) line:nth-of-type(5){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=ce44878b128b
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  autonumber
  Page->>+Host: open
  alt found
    Host->>+Disk: read
    Disk-->>-Host: bytes
  else missing
    Host-->>Page: none
  end
  Host-->>-Page: done
```

## rect-background

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-116px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0090)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0090)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=5884db672e70
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  rect rgba(128, 128, 128, 0.15)
    Page->>Host: inside a shaded area
    opt still works
      Host->>Disk: write
    end
  end
```

## actors-and-grouped-parts

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(1) text.text{transform:translate(0px,-12px)}g:nth-of-type(9) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(9) .labelBox,g:nth-of-type(9) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-226px,15px)}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-201px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(9) line:nth-of-type(1){transform:scaleX(1.0045)}g:nth-of-type(9) line:nth-of-type(3){transform:scaleX(1.0045)}g:nth-of-type(9) line:nth-of-type(5){transform:scaleX(1.0045)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=cbfde5471db6
sequenceDiagram
  actor User
  box Desktop app
    participant Page
    participant Host
  end
  User->>Page: open
  alt allowed
    Page->>Host: read
  else refused
    Page-->>User: message
  end
```

## close-guard

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan,g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}text.messageText:nth-of-type(2){transform:translate(53px,0px)}text.messageText:nth-of-type(4){transform:translate(37px,0px)}text.messageText:nth-of-type(5){transform:translate(-98px,0px)}text.messageText:nth-of-type(6){transform:translate(-1px,0px)}g:nth-of-type(8) .labelText{transform:translate(-2px,-10px)}g:nth-of-type(8) .labelBox,g:nth-of-type(8) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-124px,15px)}g:nth-of-type(9) .labelText{transform:translate(63px,-9px)}g:nth-of-type(9) .labelBox,g:nth-of-type(9) line:nth-of-type(4){transform:translate(63px,0px)}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-188px,15px)}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-163px,0px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(8) line:nth-of-type(1){transform:scaleX(1.0084)}g:nth-of-type(8) line:nth-of-type(3){transform:scaleX(1.0084)}g:nth-of-type(9) line:nth-of-type(1){transform:scaleX(0.8770)}g:nth-of-type(9) line:nth-of-type(3){transform:scaleX(0.8770)}g:nth-of-type(9) line:nth-of-type(5){transform:scaleX(0.8770)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=57ce21ca9701
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: turn the close guard on
  Host->>Host: hold the close
  Host-->>Page: close requested
  alt save is running
    Page->>Page: wait for it
  else unsaved changes
    Page->>Disk: save
    opt person picks Discard
      Page->>Host: quit
    end
  end
```

## self-message-middle

```mermaid
%%{init: {"themeCSS":".aif-layout{}text.messageText:nth-of-type(2),text.messageText:nth-of-type(3){transform:translate(86px,0px)}text.messageText:nth-of-type(5){transform:translate(21px,0px)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=bddf05f51bb4
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: ask
  Host->>Host: check the request<br/>against what is allowed
  Host->>Disk: read
  Disk->>Disk: seek
```

## skipped-lifelines

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":".aif-layout{}g:nth-of-type(12) text:nth-of-type(2),g:nth-of-type(12) text:nth-of-type(2) tspan{text-anchor:start!important}text.messageText:nth-of-type(1),text.messageText:nth-of-type(5){transform:translate(-97px,0px)}text.messageText:nth-of-type(2){transform:translate(3px,0px)}text.messageText:nth-of-type(3),text.messageText:nth-of-type(4){transform:translate(97px,0px)}g:nth-of-type(12) .labelText{transform:translate(-2px,-9px)}g:nth-of-type(12) .labelBox,g:nth-of-type(12) line:nth-of-type(4){transform:translate(-2px,0px)}g:nth-of-type(12) text:nth-of-type(2){transform:translate(-216px,15px)}.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}g:nth-of-type(12) line:nth-of-type(1){transform:scaleX(1.0047)}g:nth-of-type(12) line:nth-of-type(3){transform:scaleX(1.0047)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=d22a50419b78
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  participant Backup
  participant Log
  Page->>Disk: over one
  Page->>Backup: over two lifelines
  Log-->>Page: all the way back across<br/>everything
  alt over one inside a box
    Host->>Backup: copy
  end
```

## activation-bars

```mermaid
%%{init: {"themeCSS":".aif-layout{}text.messageText:nth-of-type(2){transform:translate(49px,0px)}text.messageText:nth-of-type(5){transform:translate(27px,0px)}text.messageText:nth-of-type(6){transform:translate(-100px,0px)}text.messageText:nth-of-type(7){transform:translate(-1px,0px)}.aif-layout-end{}"}}%%
%% aif-diagram v=12.4.1 hash=42d27057926c
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>+Host: open the file the person picked
  Host->>+Host: take the lock
  Host->>+Disk: read
  Disk-->>-Host: bytes
  Host-->>-Host: locked
  Page->>Disk: peek past the busy host
  Host-->>-Page: done
```
