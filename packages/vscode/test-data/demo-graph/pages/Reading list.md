- #+BEGIN_QUERY
  {:title "Reading now"
   :query [:find (pull ?b [*])
           :where (property ?b :status "reading")]}
  #+END_QUERY
- [[The Overstory]]
  status:: reading
- [[Braiding Sweetgrass]]
  status:: done
