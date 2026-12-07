/**
 * @file language for image/video processing specification
 * @author jan hranicka <hranickajan@seznam.cz>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

module.exports = grammar({
  name: "vinx",

  extras: ($) => [
    /\s/, // whitespace
    $.comment,
  ],

  conflicts: $ => [
    [$.signature,$.sequence],
    [$.signature,$.value],
    [$.iterator,$.value],
  ],

  word: $ => $.keyword,

  rules: {
    // the source file consists of either
    //  * acion definitions ($.action)
    //  * operation/structure definitions (both covered by $.definition)
    //  * direct statements
    source_file: $ => repeat($._stmt),
    _stmt: $ => prec(1, choice(
      $.action,
      $.definition,
      $.event,
    )),

    ///////////////////////////////////////
    //               TYPES               //
    ///////////////////////////////////////

    type: $ => choice(
      $.type_nest,
      $.type_val,
    ),
    type_nest: $ => seq(
      '[',
      field("type", $.type),
      ']',
    ),
    type_val: $ => /[A-Z][a-z_A-Z]*/,

    ///////////////////////////////////////
    //              ACTIONS              //
    ///////////////////////////////////////

    action: $ => seq(
      optional(field("label", $.string)),
      field("trigger", $.trigger),
      field("events", $.events),
    ),
    _label: $ => $.string,
    trigger: $ => seq(
      optional(field("deactivated", '!')),
      field("onetime", $.repeat_quantifier),
      optional(field("step", $.value)),
      field("unit", $.time_unit),
    ),
    repeat_quantifier: $ => choice(
      field('repeated','every'),
      field('onetime','at'),
    ),
    time_unit: $ => choice(
      field('frame', choice(
        'frame', 'frames'
      )),
      field('second', choice(
        's', 'second', 'seconds'
      )),
      field('millisecond', choice(
        'ms', 'millisecond', 'milliseconds'
      )),
    ),

    //////////////////////////////////////
    //              EVENTS              //
    //////////////////////////////////////

    // event is a single effect that can occur ended by a semicolon.
    event: $ => seq(
      choice(
        $.expr,
        $.assignment,
        $.var_definition,
      ),
      ';'),
    events: $ => choice(
      $.event,
      seq(
        '{',
        repeat($.event),
        '}',
      ),
    ),

    var_definition: $ => prec(3, choice(
      $._var_type_def,
      $._var_val_def,
      $._var_type_val_def,
    )),
    _var_type_def: $ => seq(
      field("name", $.variable),
      ':',
      field("type", $.type),
    ),
    _var_val_def: $ => prec(4, seq(
      field("name", $.variable),
      ':=',
      field("val", $.expr),
    )),
    _var_type_val_def: $ => seq(
      field("name", $.variable),
      ':',
      field("type", $.type),
      '=',
      field("val", $.expr),
    ),
    assignment: $ => seq(
      field("lhs", $.variable),
      '=',
      field("rhs", $.expr),
    ),

    ///////////////////////////////////////
    //            DEFINITIONS            //
    ///////////////////////////////////////

    definition: $ => seq(
      field("signature", $.signature),
      ':=',
      field("body", $.definition_body),
    ),
    signature: $ => repeat1(
      choice(
        $.keyword,
        $.variable,
        $.iterator,
      )
    ),
    definition_body: $ => choice(
      $._definition_stmt,
      seq(
        '{',
        repeat($._definition_stmt),
        '}'
      )
    ),
    _definition_stmt: $ => choice(
      $.definition,
      $.event,
    ),
    iterator: $ => seq(
      '[',
      field("variable", $.variable),
      optional(field("main", '*')),
      ']',
    ),

    ///////////////////////////////////////
    //            EXPRESSIONS            //
    ///////////////////////////////////////

    expr: $ => prec(1, choice(
      $.value,
      $.sequence,
    )),

    // sequence of keywords and values
    // such as: `draw [$rect1, $rect2] with the color #181818`
    sequence: $ => repeat1(
      choice(
        $.keyword,
        $.value,
      )
    ),

    // keyword is just a lowercase word
    keyword: $ => /[a-z]+/,

    //////////////////////////////////////
    //              VALUES              //
    //////////////////////////////////////

    // general value: either variable, literal, or a parenthesized expression
    value: $ => choice(
      $.variable,
      $.number,
      $.position,
      $.vector,
      $.color,
      $.effect,
      $.direction,
      $.string,
      $.paren,
    ),

    // parenthesized expression
    paren: $ => seq(
      '(',
      field("value", $.expr),
      ')',
    ),

    // vector of values
    // syntactically, it can be heterogenous, but the semantics demands the elements to have a same type
    vector: $ => seq(
      '[',
      commaSep($.expr),
      ']',
    ),

    // a variable is alphanumeric identifier (possibly with underscores) prefixed with the `$` symbol
    // such as: $hello, $this_variable_has_a_long_name, $1
    variable: $ => /\$[a-z_0-9]+/,

    // a whole number (can be negative)
    number: $ => /[-]?\d+/,

    // position (tuple containing two numbers)
    // the check that it truly contains numbers is made in semantic analysis
    position: $ => seq(
      '(',
      field("x", $.expr),
      ',',
      field("y", $.expr),
      ')',
    ),

    // effect to draw with
    // this feels really outdated, so it is expactable that they are changed
    // also only `inversed` works properly and `randomized` is hella slow
    effect: $ => choice(
      'randomized',
      'blurred',
      'inversed',
    ),

    // string values behave similarly to other languages
    // they can contain escape sequences, but they are not currently processed properly
    string: $ => seq(
      '"',
      field("value", repeat(choice(
        /[^"\\\n]/,
        /\\./
      ))),
      '"'
    ),

    // directions can be specified only by their name
    direction: $ => choice(
      'up',
      'down',
      'left',
      'right',
    ),

    // color can be defined by either name (red, green) or hex value
    // currently, we expect all colors to have full opacity
    color: $ => choice(
      $.color_name,
      $.color_value,
    ),
    color_value: $ => /#[\da-fA-F]{6}/,
    color_name: $ => choice(
      'red',
      'green',
      'blue',
      'yellow',
      'black',
      'brown',
      'cyan',
      'purple',
      'orange',
      'white',
      'pink',
    ),

    // comments are the same as in C or JS
    //  * line comments
    /*  * block comments  */
    comment: $ => token(
      choice(
        seq("//", /.*/), 
        seq("/*", /[^*]*\*+([^/*][^*]*\*+)*/, "/")
      ),
    ),
  }
});

/**
 * Rules separated with comma. 
 * This is used for values in a vector, such as \[$x,$y\].
 * This function allows a trailing comma (only if there is some rule present).
 */
function commaSep(rule) {
  return optional(commaSep1(rule))
}

// Helper function, in which the rule needs to be present.
function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)), optional(','))
}
