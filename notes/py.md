---
tags: [COS, computersystemer, python]
course: Computersystemer (COS) – SDU
book: "Brookshear & Brylow – Computer Science: An Overview, 13e"
sections: [1.8, 2.6, 4.5, 5.2, 5.4, 5.5]
---

# COS Python til eksamen – reading code

> [!abstract] The big picture
> The exam shows short Python snippets and asks **what they print**, **which line never runs**, **which version matches a described algorithm**, or **which function is missing**. You never write code – you **trace** it. The skill: run the code in your head with a small table of variable values.

---

## 1. How to trace code (the method)
1. Write each variable as a column.
2. Go line by line from the top (Python is **interpreted**, top to bottom).
3. For each loop pass, write a new row. Check the loop condition **before** each pass.
4. Note every `print` output in order.

> [!example] Trace
> ```python
> x = 3
> s = 0
> while x > 0:
>     s += x
>     x -= 1
> print(s)
> ```
> | x | s |
> |---|---|
> | 3 | 0 |
> | 2 | 3 |
> | 1 | 5 |
> | 0 | 6 | → loop stops, prints **6**.

## 2. Types and operators

| Operator | Meaning | Example |
|---|---|---|
| `+ - *` | arithmetic | `7 * 2 = 14` |
| `/` | division, **always float** | `7 / 2 = 3.5`, `4 / 2 = 2.0` |
| `//` | integer (floor) division | `7 // 2 = 3`, `-7 // 2 = -4` |
| `%` | remainder (modulo) | `7 % 2 = 1` → odd test: `n % 2 == 1` |
| `**` | power | `2 ** 5 = 32` |
| `==  !=  <  >  <=  >=` | comparison → `True`/`False` | `1 == 2` is `False` |
| `and  or  not` | **logical** operators | `True and False` → `False` |
| `&  |  ^  ~  <<  >>` | **bitwise** operators on integers | `0b1101 | 0b1001 = 0b1101` |

> [!warning] Logical vs bitwise
> `and/or/not` are **logical** (Boolean). `& | ^` are **bitwise** – they work on each bit. On the exam, "contains logical operators" may count bitwise `| & ^` too, since they compute AND/OR/XOR bit by bit. `*` is never logical.

- `=` assigns; `==` compares.
- Literals: `0b1011` binary, `0x2B` hex, `0o17` octal. `bin(5) = '0b101'`, `hex(255) = '0xff'`, `int('101', 2) = 5`.
- `input()` always returns a **string** → `int(input())`.
- Strings: `'ab' + 'cd' = 'abcd'`, `'ha' * 3 = 'hahaha'`, `s[0]` first char, `s[-1]` last, `s[1:3]` chars 1 and 2, `s.upper()`, `len(s)`.

## 3. Branches – which print can never run?
```python
if i == 1:
    print('1 == 1')
elif i > 1:
    print('1 > 1')
elif i == 2:
    print('1 == 2')     # never runs: i == 2 already caught by i > 1
else:
    print('something else')   # never runs if i ≥ 1 (positive integer)
```
**Rule:** `elif`/`else` branches are only checked if **all earlier conditions were False**. Look for a branch whose condition is already *covered* by an earlier one.

## 4. Loops
- `while cond:` repeats while cond is True (**pretest loop** – may run 0 times).
- `for i in range(n)`: i = 0, 1, …, **n−1** (end excluded). `range(a, b)` = a … b−1. `range(a, b, step)`.
- `for ch in 'abc'` / `for x in [1, 2, 3]` loops over items.
- `break` leaves the loop, `continue` jumps to the next pass.
- Off-by-one errors are the classic trap: does the loop start at y or y+1? Is the end `<` or `<=`?

> [!example] Matching code to a description: "print the next x even numbers after y"
> ```python
> def print_even(x, y):
>     n = y + 1          # "after y" → start at y+1
>     i = 0              # how many printed
>     while i < x:       # need x numbers
>         if n % 2 == 0:
>             print(n)
>             i += 1
>         n += 1
> ```
> Starting at `n = y` is wrong if y is even (y itself would be printed). Check each version against one small test case, e.g. x=2, y=4 → should print 6, 8.

## 5. Functions
```python
def area(r):
    return 3.14 * r ** 2
print(area(2))   # 12.56
```
- `def` only *defines*; the body runs when called.
- A function without `return` returns `None`.
- Parameters are local; changes inside don't affect variables outside (for numbers/strings).
- **Recursion:** a function that calls itself, with a **base case** that stops it.

## 6. Lists
`a = [3, 1, 2]`, `a[0] = 3`, `a.append(5)`, `len(a)`, `a.sort()`, `a[1:]`, `for x in a:`.

## 7. Sockets (see [[COS Kapitel 4 - Networking and the Internet]])
Server: `socket → bind → listen → accept → recv/send → close`. Client: `socket → connect → send/recv → close`.

## 8. Bits in Python (ch. 2.6)
```python
x = 0b10110110
x & 0x0F     # keep low 4 bits  → 0b0110
x | 0x80     # set the top bit
x ^ 0xFF     # flip all bits    → 0b01001001
x >> 2       # shift right 2    → 0b101101
```

---

## Practice

> [!question]- 1. What does `print(7 // 2, 7 % 2, 7 / 2)` print?
> `3 1 3.5`

> [!question]- 2. What prints? `for i in range(1, 6, 2): print(i)`
> 1, 3, 5

> [!question]- 3. `print(42 & 3)`?
> 42 = 101010, 3 = 000011 → `000010` = **2**.

> [!question]- 4. `x = 5; if x > 3: print('A') elif x > 4: print('B') else: print('C')`?
> **A** only – after the first True branch, the rest are skipped.

> [!question]- 5. How many times does this print? `i = 10; while i > 0: print(i); i -= 3`
> i = 10, 7, 4, 1 → **4 times**.
