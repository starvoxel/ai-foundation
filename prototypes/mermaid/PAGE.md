# Mermaid title alignment prototype

Throw-away. "Before" is plain Mermaid; "After" has the generated init line.

## GitHub's Mermaid version

```mermaid
info
```

## alt-else

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-190px,0px)}"}}%%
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

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  Page->>Host: save
  opt backup is due
    Host->>Disk: copy old file
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}"}}%%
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

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop every five minutes
    Page->>Host: autosave
    Host->>Disk: write
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-215px,15px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-190px,0px)}g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(4){transform:translate(-190px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-90px,0px)}g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(4){transform:translate(-90px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(9) .labelText{transform:translate(0px,-9px)}g:nth-of-type(10) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-220px,15px)}g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-195px,0px)}g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(10) text:nth-of-type(2){transform:translate(-220px,15px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(9) .labelText{transform:translate(0px,-10px)}g:nth-of-type(10) .labelText{transform:translate(0px,-10px)}g:nth-of-type(11) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(10) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(11) text:nth-of-type(2),g:nth-of-type(11) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(11) text:nth-of-type(2){transform:translate(-115px,15px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-90px,0px)}"}}%%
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

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the file changed on disk since the last time the page read it
    Page->>Host: warn
  else the file is exactly as it was when the page last read it
    Host->>Disk: write
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(4){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(5),g:nth-of-type(8) text:nth-of-type(5) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(5){transform:translate(-190px,0px)}g:nth-of-type(8) text:nth-of-type(6),g:nth-of-type(8) text:nth-of-type(6) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(6){transform:translate(-190px,0px)}g:nth-of-type(8) text:nth-of-type(7),g:nth-of-type(8) text:nth-of-type(7) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(7){transform:translate(-190px,0px)}"}}%%
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the file changed on disk since the last time the page read it
    Page->>Host: warn
  else the file is exactly as it was when the page last read it
    Host->>Disk: write
  end
```

## long-title-narrow-box

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  opt only when the person has asked for a manual save from the menu
    Page->>Page: mark it
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-16px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-16px,15px)}g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(4){transform:translate(-16px,15px)}g:nth-of-type(8) text:nth-of-type(5),g:nth-of-type(8) text:nth-of-type(5) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(5){transform:translate(-16px,15px)}g:nth-of-type(8) text:nth-of-type(6),g:nth-of-type(8) text:nth-of-type(6) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(6){transform:translate(-16px,15px)}g:nth-of-type(8) text:nth-of-type(7),g:nth-of-type(8) text:nth-of-type(7) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(7){transform:translate(-16px,15px)}"}}%%
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  opt only when the person has asked for a manual save from the menu
    Page->>Page: mark it
  end
```

## title-with-br

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-215px,15px)}g:nth-of-type(8) text:nth-of-type(4),g:nth-of-type(8) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(4){transform:translate(-190px,0px)}g:nth-of-type(8) text:nth-of-type(5),g:nth-of-type(8) text:nth-of-type(5) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(5){transform:translate(-190px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(9) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-115px,15px)}"}}%%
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

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  alt yes
    Page->>Host: go
  else no
    Host-->>Page: stop
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(6) .labelText{transform:translate(0px,-9px)}g:nth-of-type(6) text:nth-of-type(2),g:nth-of-type(6) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(6) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(6) text:nth-of-type(3),g:nth-of-type(6) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(6) text:nth-of-type(3){transform:translate(-90px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(14) .labelText{transform:translate(0px,-10px)}g:nth-of-type(15) .labelText{transform:translate(0px,-9px)}g:nth-of-type(14) text:nth-of-type(2),g:nth-of-type(14) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(14) text:nth-of-type(2){transform:translate(-215px,15px)}g:nth-of-type(15) text:nth-of-type(2),g:nth-of-type(15) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(15) text:nth-of-type(2){transform:translate(-520px,15px)}g:nth-of-type(15) text:nth-of-type(3),g:nth-of-type(15) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(15) text:nth-of-type(3){transform:translate(-495px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(9) .labelText{transform:translate(0px,-9px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-140px,15px)}g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-115px,0px)}g:nth-of-type(9) text:nth-of-type(4),g:nth-of-type(9) text:nth-of-type(4) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(4){transform:translate(-115px,0px)}"}}%%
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

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  loop until done
    Page->>Page: count what is left
    Page->>Host: next batch
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-78px,15px)}"}}%%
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

**Before**

```mermaid
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the usual path
    Page->>Host: send every transaction in batches of five hundred rows
    Host->>Disk: write a temporary file, flush it, then rename it over the target
  else the other path
    Host-->>Page: a typed failure with a plain message and no file content
  end
```

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-456px,15px)}g:nth-of-type(8) text:nth-of-type(3),g:nth-of-type(8) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(3){transform:translate(-431px,0px)}"}}%%
sequenceDiagram
  participant Page
  participant Host
  participant Disk
  alt the usual path
    Page->>Host: send every transaction in batches of five hundred rows
    Host->>Disk: write a temporary file, flush it, then rename it over the target
  else the other path
    Host-->>Page: a typed failure with a plain message and no file content
  end
```

## autonumber-activation

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(10) .labelText{transform:translate(0px,-9px)}g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(10) text:nth-of-type(2){transform:translate(-217px,15px)}g:nth-of-type(10) text:nth-of-type(3),g:nth-of-type(10) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(10) text:nth-of-type(3){transform:translate(-192px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(9) .labelText{transform:translate(0px,-9px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-225px,15px)}g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-200px,0px)}"}}%%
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

**Before**

```mermaid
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

**After**

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(9) .labelText{transform:translate(0px,-9px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-123px,15px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-187px,15px)}g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-162px,0px)}"}}%%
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

## stale offsets (expected to look wrong)

```mermaid
%%{init: {"sequence":{"boxTextMargin":20},"themeCSS":"g:nth-of-type(8) .labelText{transform:translate(0px,-10px)}g:nth-of-type(9) .labelText{transform:translate(0px,-9px)}g:nth-of-type(10) .labelText{transform:translate(0px,-10px)}g:nth-of-type(8) text:nth-of-type(2),g:nth-of-type(8) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(8) text:nth-of-type(2){transform:translate(-115px,15px)}g:nth-of-type(9) text:nth-of-type(2),g:nth-of-type(9) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(2){transform:translate(-220px,15px)}g:nth-of-type(9) text:nth-of-type(3),g:nth-of-type(9) text:nth-of-type(3) tspan{text-anchor:start!important}g:nth-of-type(9) text:nth-of-type(3){transform:translate(-195px,0px)}g:nth-of-type(10) text:nth-of-type(2),g:nth-of-type(10) text:nth-of-type(2) tspan{text-anchor:start!important}g:nth-of-type(10) text:nth-of-type(2){transform:translate(-220px,15px)}"}}%%
sequenceDiagram
  participant User
  participant Page
  participant Host
  participant Disk
  opt first run
    User->>Page: start
  end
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
